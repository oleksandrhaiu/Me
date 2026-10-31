import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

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
  create table auth.users (id uuid primary key);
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
  it("создают все 15 таблиц с включённым RLS", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r'`,
    );
    expect(rows).toHaveLength(15);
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
  it("не допускают две активные игровые сессии", async () => {
    const start = `insert into game_sessions (user_id, planned_minutes) values ('${BOB}', 30)`;
    await db.query(start);
    await expect(db.query(start)).rejects.toThrow(/game_sessions_one_active_idx/);
  });

  it("требуют заметку при закрытии важной задачи", async () => {
    const close = (note: string) =>
      db.query(
        `insert into focus_tasks (user_id, day_date, title, is_important, status, done_at, note)
         values ($1, '2026-01-01', 'Важная', true, 'done', now(), $2)`,
        [BOB, note],
      );
    await expect(close(" ")).rejects.toThrow(/check constraint/);
    await expect(close("Готово")).resolves.toBeDefined();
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
