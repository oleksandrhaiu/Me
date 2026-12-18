import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

const MIGRATIONS = join(__dirname, "../supabase/migrations");
const ALICE = "00000000-0000-0000-0000-00000000000a";
const BOB = "00000000-0000-0000-0000-00000000000b";

const db = new PGlite();

// Минимальная имитация того, что Supabase создаёт сам: роли, auth.users, auth.uid().
const SUPABASE_SHIM = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email_confirmed_at timestamptz,
      raw_app_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  alter default privileges in schema public
    grant all on tables to anon, authenticated, service_role;
`;

async function as<T>(role: string, userId: string, sql: string): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    await tx.exec(`set local role ${role}`);
    return (await tx.query<T>(sql)).rows;
  });
}

beforeAll(async () => {
  await db.exec(SUPABASE_SHIM);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  await db.query("insert into auth.users (id) values ($1), ($2)", [ALICE, BOB]);
}, 60_000);

describe("миграции", () => {
  it("создают все 29 таблиц с включённым RLS", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r'`,
    );
    expect(rows).toHaveLength(29);
    expect(rows.filter((r) => !r.relrowsecurity)).toEqual([]);
  });

  it("создают профиль, настройки и банк для нового пользователя", async () => {
    const [settings] = await as<Record<string, unknown>>(
      "authenticated",
      ALICE,
      `select weekday_bed_start, weekday_limit_minutes, penalty_limit_minutes,
              emergency_limit_minutes, balance_minutes, day_close_time
       from settings join weekend_bank using (user_id) join profiles using (user_id)`,
    );
    expect(settings).toEqual({
      weekday_bed_start: "22:30:00",
      weekday_limit_minutes: 120,
      penalty_limit_minutes: 45,
      emergency_limit_minutes: 60,
      balance_minutes: 0,
      day_close_time: "04:00:00",
    });
  });
});

describe("RLS", () => {
  it("показывает пользователю только его строки", async () => {
    const rows = await as<{ user_id: string }>("authenticated", ALICE, "select user_id from profiles");
    expect(rows).toEqual([{ user_id: ALICE }]);
  });

  it("не пускает анонимного посетителя", async () => {
    await expect(as("anon", "", "select * from profiles")).rejects.toThrow(/permission denied/);
  });

  it("не даёт клиенту записать отметку сна или лимит напрямую", async () => {
    await expect(
      as(
        "authenticated",
        ALICE,
        `insert into sleep_logs (user_id, day_date, bedtime_at) values ('${ALICE}', '2026-01-01', now())`,
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      as("authenticated", ALICE, "update settings set weekday_limit_minutes = 999"),
    ).rejects.toThrow(/permission denied/);
  });

  it("разрешает запись серверному ключу", async () => {
    const rows = await as(
      "service_role",
      ALICE,
      `insert into focus_tasks (user_id, day_date, title) values ('${ALICE}', '2026-01-01', 'Задача') returning id`,
    );
    expect(rows).toHaveLength(1);
  });
});

describe("ограничения", () => {
  it("дело без даты можно хранить, но не закрыть", async () => {
    const add = (status: string) =>
      db.query(
        `insert into focus_tasks (user_id, title, status, done_at)
         values ($1, 'Когда-нибудь', $2, case when $2 = 'done' then now() end)`,
        [BOB, status],
      );
    await expect(add("open")).resolves.toBeDefined();
    await expect(add("done")).rejects.toThrow(/check constraint/);
    await db.query("select carry_over_tasks($1, '2026-04-01')", [BOB]);
    const { rows } = await db.query("select day_date, status from focus_tasks where user_id = $1", [BOB]);
    expect(rows).toEqual([{ day_date: null, status: "open" }]);
  });
});

describe("перенос задач", () => {
  const carry = (today: string) => db.query("select carry_over_tasks($1, $2)", [ALICE, today]);

  it("переносит только незакрытые, считает переносы и не создаёт дублей", async () => {
    await db.query("delete from focus_tasks where user_id = $1", [ALICE]);
    await db.query(
      `insert into focus_tasks (user_id, day_date, title, status, done_at) values
         ($1, '2026-03-02', 'Открытая', 'open', null),
         ($1, '2026-03-02', 'Закрытая', 'done', now())`,
      [ALICE],
    );

    await carry("2026-03-03");
    await carry("2026-03-03");
    await carry("2026-03-04");

    const { rows } = await db.query(
      `select title, day_date::text, status, carried_from_date::text, carry_count
       from focus_tasks where user_id = $1 order by title desc, day_date`,
      [ALICE],
    );
    expect(rows).toEqual([
      { title: "Открытая", day_date: "2026-03-02", status: "carried", carried_from_date: null, carry_count: 0 },
      { title: "Открытая", day_date: "2026-03-03", status: "carried", carried_from_date: "2026-03-02", carry_count: 1 },
      { title: "Открытая", day_date: "2026-03-04", status: "open", carried_from_date: "2026-03-03", carry_count: 2 },
      { title: "Закрытая", day_date: "2026-03-02", status: "done", carried_from_date: null, carry_count: 0 },
    ]);
  });

  it("недоступен клиенту напрямую", async () => {
    await expect(
      as("authenticated", ALICE, `select carry_over_tasks('${ALICE}', '2026-03-05')`),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("игровые сессии", () => {
  const DAY = "2026-04-01";
  const start = (time: string, granted = 120) =>
    db.query("select start_game_session($1, $2, 'normal', $3, $4, 'Dota 2', 'rest', 4)", [
      BOB, DAY, granted, `${DAY}T${time}Z`,
    ]);
  const finish = (time: string, manual: boolean) =>
    db.query("select finish_game_session($1, $2, $3)", [BOB, `${DAY}T${time}Z`, manual]);
  const sessions = async () =>
    (
      await db.query(
        `select planned_minutes, ended_reason, used_minutes,
                extract(epoch from ended_at - started_at)::int as seconds
         from game_sessions join game_bank b on b.id = bank_id order by started_at`,
      )
    ).rows;

  beforeEach(async () => {
    await db.query("delete from game_bank where user_id = $1", [BOB]);
  });

  it("повторный старт не создаёт вторую сессию", async () => {
    await start("15:00:00");
    await start("15:00:01");
    expect(await sessions()).toHaveLength(1);
  });

  it("остановка списывает начатые минуты, следующая сессия получает остаток", async () => {
    await start("15:00:00");
    await finish("15:30:01", true);
    await start("16:00:00", 89);
    expect(await sessions()).toEqual([
      { planned_minutes: 120, ended_reason: "manual", used_minutes: 31, seconds: 1801 },
      { planned_minutes: 89, ended_reason: null, used_minutes: 31, seconds: null },
    ]);
  });

  it("не завершает сессию раньше времени без команды пользователя", async () => {
    await start("15:00:00");
    await finish("16:59:59", false);
    expect(await sessions()).toMatchObject([{ ended_reason: null, used_minutes: 0 }]);
  });

  it("по истечении закрывает ровно в момент конца, даже если проверка опоздала", async () => {
    await start("15:00:00");
    await finish("19:00:00", false);
    await finish("19:01:00", false);
    expect(await sessions()).toEqual([
      { planned_minutes: 120, ended_reason: "bank_empty", used_minutes: 120, seconds: 7200 },
    ]);
  });

  it("без минут сессия не начинается", async () => {
    await start("18:00:00", 0);
    expect(await sessions()).toEqual([]);
  });

  it("недоступны клиенту напрямую", async () => {
    await expect(
      as("authenticated", BOB, `select finish_game_session('${BOB}', now(), true)`),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("подзадачи", () => {
  it("при переносе остаются у того же дела", async () => {
    await db.query("delete from focus_tasks where user_id = $1", [BOB]);
    const add = async (title: string, day: string | null, status: string, parent: string | null) => {
      const { rows } = await db.query<{ id: string }>(
        `insert into focus_tasks (user_id, title, day_date, status, done_at, parent_id, tags, pinned)
         values ($1, $2, $3, $4, case when $4 = 'done' then now() end, $5, '{дом}', true) returning id`,
        [BOB, title, day, status, parent],
      );
      return rows[0].id;
    };
    const parent = await add("Главное", "2026-03-10", "open", null);
    await add("Открытая", "2026-03-10", "open", parent);
    await add("Сделанная", "2026-03-10", "done", parent);
    await add("Без даты", null, "open", parent);
    await db.query("select carry_over_tasks($1, '2026-03-11')", [BOB]);
    await db.query("select carry_over_tasks($1, '2026-03-12')", [BOB]);

    const { rows } = await db.query(
      `select t.title, p.title as parent, p.day_date::text as day, t.tags, t.pinned
       from focus_tasks t join focus_tasks p on p.id = t.parent_id
       where t.user_id = $1 and t.status <> 'carried' order by t.title`,
      [BOB],
    );
    const row = (title: string) => ({
      title, parent: "Главное", day: "2026-03-12", tags: ["дом"], pinned: true,
    });
    expect(rows).toEqual([row("Без даты"), row("Открытая"), row("Сделанная")]);
    await db.query("delete from focus_tasks where user_id = $1", [BOB]);
  });
});

describe("фокус", () => {
  it("одновременно идёт только один, удаление задачи его не стирает", async () => {
    const { rows } = await db.query<{ id: string }>(
      `insert into focus_tasks (user_id, day_date, title, difficulty, plan, priority)
       values ($1, '2026-04-02', 'Сложная', 'hard', 'Разобью', 3) returning id`,
      [BOB],
    );
    const start = () =>
      db.query(
        `insert into focus_sessions (user_id, day_date, task_id, started_at, resumed_at)
         values ($1, '2026-04-02', $2, now(), now())`,
        [BOB, rows[0].id],
      );
    await start();
    await expect(start()).rejects.toThrow(/duplicate key/);

    await db.query("select carry_over_tasks($1, '2026-04-03')", [BOB]);
    const carried = await db.query(
      "select difficulty, plan, priority from focus_tasks where user_id = $1 and day_date = '2026-04-03'",
      [BOB],
    );
    expect(carried.rows).toEqual([{ difficulty: "hard", plan: "Разобью", priority: 3 }]);

    await db.query("delete from focus_tasks where id = $1", [rows[0].id]);
    const left = await db.query("select task_id from focus_sessions where user_id = $1", [BOB]);
    expect(left.rows).toEqual([{ task_id: null }]);
  });

  it("клиент не может записать себе минуты", async () => {
    await expect(
      as("authenticated", BOB, "update focus_sessions set active_seconds = 9999"),
    ).rejects.toThrow(/permission denied/);
    expect(await as("authenticated", ALICE, "select id from focus_sessions")).toEqual([]);
  });
});

describe("карты", () => {
  const addMap = async (user: string) =>
    (
      await db.query<{ id: string }>(
        "insert into roadmaps (user_id, title) values ($1, 'FastAPI') returning id",
        [user],
      )
    ).rows[0].id;
  const addNode = async (user: string, map: string, title: string, parent: string | null = null) =>
    (
      await db.query<{ id: string }>(
        `insert into roadmap_nodes (user_id, roadmap_id, title, parent_id)
         values ($1, $2, $3, $4) returning id`,
        [user, map, title, parent],
      )
    ).rows[0].id;
  const titles = async () =>
    (
      await db.query<{ title: string }>("select title from roadmap_nodes order by position, title")
    ).rows.map(({ title }) => title);

  beforeEach(async () => {
    await db.query("delete from roadmaps");
  });

  it("не дают вложить блок в чужую карту или под блок из другой карты", async () => {
    const map = await addMap(ALICE);
    const stage = await addNode(ALICE, map, "Основы");
    await expect(addNode(BOB, map, "Чужой")).rejects.toThrow(/foreign key/);
    await expect(addNode(ALICE, await addMap(ALICE), "Тема", stage)).rejects.toThrow(/foreign key/);
  });

  it("удаляются вместе с вложенными блоками", async () => {
    const map = await addMap(ALICE);
    const stage = await addNode(ALICE, map, "Основы");
    await addNode(ALICE, map, "Пункт", await addNode(ALICE, map, "Тема", stage));
    await addNode(ALICE, map, "Тесты");
    await db.query("delete from roadmap_nodes where id = $1", [stage]);
    expect(await titles()).toEqual(["Тесты"]);
    await db.query("delete from roadmaps where id = $1", [map]);
    expect(await titles()).toEqual([]);
  });

  it("в пару ставят только этапы, важность — из списка", async () => {
    const map = await addMap(ALICE);
    const stage = await addNode(ALICE, map, "Основы");
    const topic = await addNode(ALICE, map, "Тема", stage);
    const pair = (id: string) =>
      db.query("update roadmap_nodes set pair_id = gen_random_uuid() where id = $1", [id]);
    await expect(pair(stage)).resolves.toBeDefined();
    await expect(pair(topic)).rejects.toThrow(/check constraint/);
    const level = (value: string) =>
      db.query("update roadmap_nodes set level = $2 where id = $1", [topic, value]);
    await expect(level("core")).resolves.toBeDefined();
    await expect(level("срочно")).rejects.toThrow(/check constraint/);
  });

  it("уже добавленные темы при миграции остаются через одну: справа, слева", async () => {
    const map = await addMap(ALICE);
    const stage = await addNode(ALICE, map, "Этап");
    const topics = [];
    for (const title of ["А", "Б", "В"]) topics.push(await addNode(ALICE, map, title, stage));
    for (const title of ["Г", "Д"]) await addNode(ALICE, map, title, topics[0]);
    await db.query("select order_roadmap_nodes($1, $2)", [ALICE, topics]);
    const sql = readFileSync(join(MIGRATIONS, "20260101002200_roadmap_sides.sql"), "utf8");
    await db.exec(sql.slice(sql.indexOf("update ")));
    const { rows } = await db.query<{ title: string }>("select title from roadmap_nodes where on_left");
    expect(rows).toEqual([{ title: "Б" }]);
  });

  it("место на холсте — обе координаты или ни одной", async () => {
    const stage = await addNode(ALICE, await addMap(ALICE), "Этап");
    const put = (x: number | null, y: number | null) =>
      db.query("update roadmap_nodes set x = $2, y = $3 where id = $1", [stage, x, y]);
    await expect(put(10, -20)).resolves.toBeDefined();
    await expect(put(null, null)).resolves.toBeDefined();
    await expect(put(10, null)).rejects.toThrow(/check constraint/);
    await expect(put(10, 999_999)).rejects.toThrow(/check constraint/);
  });

  it("дело помнит свой блок после переноса и остаётся, когда карту удалили", async () => {
    const map = await addMap(ALICE);
    const stage = await addNode(ALICE, map, "Этап");
    await db.query(
      `insert into focus_tasks (user_id, day_date, title, difficulty, node_id)
       values ($1, '2025-03-01', 'Дело с карты', 'easy', $2)`,
      [ALICE, stage],
    );
    await db.query("select carry_over_tasks($1, '2025-03-02')", [ALICE]);
    const open = async () =>
      (
        await db.query<{ node_id: string | null }>(
          "select node_id from focus_tasks where title = 'Дело с карты' and status = 'open'",
        )
      ).rows;
    expect(await open()).toEqual([{ node_id: stage }]);
    await db.query("delete from roadmaps where id = $1", [map]);
    expect(await open()).toEqual([{ node_id: null }]);
    await db.query("delete from focus_tasks where title = 'Дело с карты'");
  });

  it("меняют порядок только своих блоков", async () => {
    const map = await addMap(ALICE);
    const ids = [await addNode(ALICE, map, "А"), await addNode(ALICE, map, "Б")];
    const order = (user: string) =>
      db.query("select order_roadmap_nodes($1, $2)", [user, ids.toReversed()]);
    await order(BOB);
    expect(await titles()).toEqual(["А", "Б"]);
    await order(ALICE);
    expect(await titles()).toEqual(["Б", "А"]);
  });

  it("видны только хозяину, а пишет в них только сервер", async () => {
    await addNode(ALICE, await addMap(ALICE), "Основы");
    for (const table of ["roadmaps", "roadmap_nodes"]) {
      expect(await as("authenticated", ALICE, `select id from ${table}`)).toHaveLength(1);
      expect(await as("authenticated", BOB, `select id from ${table}`)).toEqual([]);
      await expect(as("authenticated", ALICE, `delete from ${table}`)).rejects.toThrow(
        /permission denied/,
      );
    }
    await expect(
      as("authenticated", ALICE, `select order_roadmap_nodes('${ALICE}', '{}')`),
    ).rejects.toThrow(/permission denied/);
  });
});

describe("экстренная разблокировка", () => {
  const unlock = async (day: string) => {
    const { rows } = await db.query<{ ok: boolean }>(
      "select emergency_unlock($1, $2, 'Устал', 60, 2, 50, true, now()) as ok",
      [BOB, day],
    );
    return rows[0].ok;
  };
  const price = async () =>
    (
      await db.query(
        `select balance_minutes, current, best from weekend_bank join streaks using (user_id)
         where user_id = $1 and kind = 'slots'`,
        [BOB],
      )
    ).rows[0];

  it("списывает цену один раз за день и не больше двух раз в месяц", async () => {
    await db.query("update weekend_bank set balance_minutes = 45 where user_id = $1", [BOB]);
    await db.query(
      "insert into streaks (user_id, kind, current, best) values ($1, 'slots', 5, 9)",
      [BOB],
    );

    expect(await unlock("2026-05-04")).toBe(true);
    expect(await price()).toEqual({ balance_minutes: 22, current: 0, best: 9 });
    expect(await unlock("2026-05-04")).toBe(true);
    expect(await price()).toMatchObject({ balance_minutes: 22 });
    expect(await unlock("2026-05-31")).toBe(true);
    expect(await unlock("2026-05-20")).toBe(false);
    expect(await price()).toMatchObject({ balance_minutes: 11 });
    expect(await unlock("2026-06-01")).toBe(true);

    const { rows } = await db.query(
      "select cost_streak, cost_bank_minutes from emergency_unlocks order by day_date limit 1",
    );
    expect(rows).toEqual([{ cost_streak: 5, cost_bank_minutes: 23 }]);
  });
});

describe("закрытие дня", () => {
  it("фиксирует итог, стрики и банк, переносит задачи и не срабатывает дважды", async () => {
    await db.query("delete from focus_tasks where user_id = $1", [ALICE]);
    await db.query(
      "insert into focus_tasks (user_id, day_date, title) values ($1, '2026-06-01', 'Хвост')",
      [ALICE],
    );
    await db.query(
      "insert into days (user_id, day_date, mode) values ($1, '2026-06-01', 'sick')",
      [ALICE],
    );
    const close = (current: number) =>
      db.query("select close_day($1, '2026-06-01', $2, $3, 15, '2026-06-15', now())", [
        ALICE,
        JSON.stringify({
          mode: "normal", sleep_status: "ok", slots_total: 9, slots_done: 0, points: 42, gate_status: "LOCKED_TASKS",
        }),
        JSON.stringify([{ kind: "sleep", habit_id: null, current, best: 7, last_day: "2026-06-01" }]),
      ]);
    await close(3);
    await close(4);

    const { rows } = await db.query(
      `select d.mode, d.points, d.sleep_status, d.closed_at is not null as closed, s.current, s.best,
              b.balance_minutes, t.day_date::text, t.carry_count
       from days d join streaks s using (user_id) join weekend_bank b using (user_id)
         join focus_tasks t on t.user_id = d.user_id and t.status = 'open'
       where d.user_id = $1 and d.day_date = '2026-06-01'`,
      [ALICE],
    );
    expect(rows).toEqual([
      {
        mode: "normal", points: 42, sleep_status: "ok", closed: true, current: 3, best: 7,
        balance_minutes: 15, day_date: "2026-06-02", carry_count: 1,
      },
    ]);
  });
});
