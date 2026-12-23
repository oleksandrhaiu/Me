import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const MIGRATIONS = join(__dirname, "../supabase/migrations");
const person = (number: number) => `00000000-0000-0000-0000-${String(number).padStart(12, "0")}`;
const [ANNA, BORYS, CLARA, DENYS, NONAME] = [1, 2, 3, 4, 5].map(person);

const db = new PGlite();
const one = async <T>(sql: string, args: unknown[] = []) =>
  Object.values((await db.query<Record<string, T>>(sql, args)).rows[0])[0];
const rows = async (sql: string, args: unknown[] = []) =>
  (await db.query<Record<string, unknown>>(sql, args)).rows;

const post = async (user: string, text: string, share: object | null = null) => {
  const id = crypto.randomUUID();
  const status = await one<string>("select add_post($1, $2, $3, $4)", [user, id, text, share]);
  return { id, status };
};
const feed = async (viewer: string) =>
  (await rows("select text from feed($1)", [viewer])).map(({ text }) => text);

beforeAll(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email_confirmed_at timestamptz,
      raw_app_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public
      grant all on tables to anon, authenticated, service_role;`);
  for (const file of readdirSync(MIGRATIONS).sort()) {
    await db.exec(readFileSync(join(MIGRATIONS, file), "utf8"));
  }
  const add = (id: string, meta: object | null) =>
    db.query("insert into auth.users values ($1, $2, now())", [id, meta]);
  await add(ANNA, { name: " Анна ", timezone: "Europe/Warsaw" });
  await add(BORYS, { name: "Борис", timezone: "Выдумка/Город" });
  await add(CLARA, { name: "Клара" });
  await add(DENYS, { name: "Денис" });
  await add(NONAME, null);
  for (let number = 10; number < 35; number++)
    await add(person(number), { name: `Гость ${number}` });
}, 60_000);

describe("регистрация", () => {
  it("берёт имя и часовой пояс, неизвестный пояс заменяет", async () => {
    expect(
      await rows("select name, timezone from profiles where user_id = any($1) order by user_id", [
        [ANNA, BORYS, NONAME],
      ]),
    ).toEqual([
      { name: "Анна", timezone: "Europe/Warsaw" },
      { name: "Борис", timezone: "Europe/Kyiv" },
      { name: "", timezone: "Europe/Kyiv" },
    ]);
  });
});

describe("вход через Google", () => {
  it("не публикует полное имя без спроса", async () => {
    await db.query("insert into auth.users values ($1, $2, now(), $3)", [
      person(99),
      { name: "Иван Иванов" },
      { provider: "google" },
    ]);
    expect(await one("select name from profiles where user_id = $1", [person(99)])).toBe("");
    expect(await rows("select name from people($1, 'иван')", [ANNA])).toEqual([]);
  });
});

describe("приватность", () => {
  it("скрытый профиль и поиск: чужим — только имя, друзьям — как было", async () => {
    await db.query("update profiles set bio = 'О Кларе', photo = 'x' where user_id = $1", [CLARA]);
    await db.query(
      `insert into settings (user_id, privacy) values ($1, '{"profile": false, "search": false}')
       on conflict (user_id) do update set privacy = excluded.privacy`,
      [CLARA],
    );
    const find = (viewer: string) =>
      rows("select name, bio, photo from people($1, 'клар')", [viewer]);
    const open = (viewer: string) =>
      rows("select name, bio, photo from people($1, '', $2)", [viewer, CLARA]);
    const full = [{ name: "Клара", bio: "О Кларе", photo: "x" }];
    const bare = [{ name: "Клара", bio: null, photo: null }];
    expect(await find(ANNA)).toEqual([]);
    expect(await open(ANNA)).toEqual(bare);
    expect(await open(CLARA)).toEqual(full);

    // Заявка ещё не дружба: фото скрыто и в ней.
    expect(await one("select add_friend($1, $2)", [ANNA, CLARA])).toBe("ok");
    expect(await rows("select photo from friends_of($1)", [ANNA])).toEqual([{ photo: null }]);
    expect(await one("select add_friend($1, $2)", [CLARA, ANNA])).toBe("ok");
    expect(await find(ANNA)).toEqual(full);
    expect(await rows("select photo from friends_of($1)", [ANNA])).toEqual([{ photo: "x" }]);
    await db.query("delete from friendships");

    // Заблокированного находит тот, кто заблокировал: иначе блок не снять.
    await db.query("insert into blocks values ($1, $2)", [ANNA, CLARA]);
    expect(await find(ANNA)).toEqual(bare);
    await db.query("delete from blocks");

    await db.query("update settings set privacy = '{}' where user_id = $1", [CLARA]);
    expect(await find(ANNA)).toEqual(full);
    await db.query("update profiles set bio = null, photo = null where user_id = $1", [CLARA]);
  });
});

describe("доступ", () => {
  it("вошедший человек не читает чужое и не вызывает функции напрямую", async () => {
    const { id } = await post(ANNA, "Моё");
    const as = (user: string, sql: string) =>
      db.transaction(async (tx) => {
        await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
        await tx.exec("set local role authenticated");
        return (await tx.query(sql)).rows;
      });
    expect(await as(ANNA, "select id from posts")).toEqual([{ id }]);
    expect(await as(BORYS, "select id from posts")).toEqual([]);
    for (const call of [`feed('${ANNA}')`, `rating('${ANNA}')`, `people('${ANNA}')`]) {
      await expect(as(BORYS, `select * from ${call}`)).rejects.toThrow(/permission denied/);
    }
    await expect(as(BORYS, `insert into blocks values ('${BORYS}', '${ANNA}')`)).rejects.toThrow(
      /permission denied/,
    );
    await db.query("delete from posts");
  });
});

describe("лента", () => {
  it("без имени писать нельзя, десять записей в час — предел", async () => {
    expect((await post(NONAME, "Привет")).status).toBe("name");
    for (let count = 0; count < 10; count++)
      expect((await post(DENYS, `${count}`)).status).toBe("ok");
    expect((await post(DENYS, "ещё")).status).toBe("often");
    await db.query("delete from posts");
  });

  it("блокировка прячет записи и комментарии в обе стороны", async () => {
    const { id } = await post(ANNA, "Пробежка");
    await post(BORYS, "Чтение");
    const comment = (user: string) =>
      one("select add_comment($1, $2, $3, 'Класс')", [user, id, crypto.randomUUID()]);
    expect(await comment(BORYS)).toBe("ok");
    expect(await comment(CLARA)).toBe("ok");
    await db.query("insert into post_likes values ($1, $2)", [id, CLARA]);
    expect(
      await rows("select likes, liked, comments from feed($1, null, null, $2)", [CLARA, id]),
    ).toEqual([{ likes: 1, liked: true, comments: 2 }]);

    await db.query("insert into blocks values ($1, $2)", [ANNA, BORYS]);
    expect(await feed(ANNA)).toEqual(["Пробежка"]);
    expect(await feed(BORYS)).toEqual(["Чтение"]);
    expect(await comment(BORYS)).toBe("missing");
    expect(await rows("select author_name from comments_of($1, $2)", [ANNA, id])).toEqual([
      { author_name: "Клара" },
    ]);
    expect(await rows("select * from comments_of($1, $2)", [BORYS, id])).toEqual([]);

    const found = async (viewer: string, query: string) =>
      await rows("select name, blocked from people($1, $2)", [viewer, query]);
    expect(await found(ANNA, "бор")).toEqual([{ name: "Борис", blocked: true }]);
    expect(await found(BORYS, "анна")).toEqual([]);
    await db.query("delete from blocks");

    await db.query("update auth.users set email_confirmed_at = null where id = $1", [BORYS]);
    expect(await found(ANNA, "бор")).toEqual([]);
    await db.query("update auth.users set email_confirmed_at = now() where id = $1", [BORYS]);
  });

  it("три жалобы скрывают запись от всех, кроме автора", async () => {
    await db.query("delete from posts");
    const { id } = await post(ANNA, "Спам");
    const report = (user: string) => one("select report_content($1, 'post', $2)", [user, id]);
    expect(await report(ANNA)).toBe("missing");
    await report(BORYS);
    await report(BORYS);
    await report(CLARA);
    expect(await feed(DENYS)).toEqual(["Спам"]);
    await report(DENYS);
    expect(await feed(CLARA)).toEqual([]);
    expect(await rows("select text, hidden from feed($1)", [ANNA])).toEqual([
      { text: "Спам", hidden: true },
    ]);
    await db.query("delete from posts where id = $1", [id]);
    expect(await one("select count(*)::int from reports where target_id = $1", [id])).toBe(3);
  });
});

describe("друзья и рейтинг", () => {
  const friend = (user: string, other: string) =>
    one<string>("select add_friend($1, $2)", [user, other]);
  const status = (user: string, other: string) =>
    one<string>("select friend_status($1, $2)", [user, other]);

  it("встречная заявка сразу становится дружбой", async () => {
    expect(await friend(NONAME, ANNA)).toBe("name");
    expect(await friend(ANNA, ANNA)).toBe("missing");
    expect(await friend(ANNA, BORYS)).toBe("ok");
    expect([await status(ANNA, BORYS), await status(BORYS, ANNA)]).toEqual(["sent", "received"]);
    expect(await friend(ANNA, BORYS)).toBe("ok");
    expect(await status(ANNA, BORYS)).toBe("sent");
    expect(await friend(BORYS, ANNA)).toBe("ok");
    expect(await status(ANNA, BORYS)).toBe("friends");
    expect(await rows("select name, friend from friends_of($1)", [BORYS])).toEqual([
      { name: "Анна", friend: "friends" },
    ]);
  });

  it("в рейтинге только те, кто согласился", async () => {
    await db.exec(`
      insert into days (user_id, day_date, points, closed_at) values
        ('${ANNA}', current_date - 1, 50, now()), ('${ANNA}', current_date - 20, 100, now()),
        ('${BORYS}', current_date - 1, 70, now()), ('${CLARA}', current_date - 1, 90, now());
      insert into streaks (user_id, kind, current, best) values
        ('${ANNA}', 'slots', 12, 12), ('${BORYS}', 'sleep', 2, 2), ('${CLARA}', 'slots', 9, 9);`);
    expect(await rows("select * from rating($1)", [ANNA])).toEqual([]);
    await db.query("update profiles set in_rating = true where user_id = any($1)", [
      [ANNA, BORYS, DENYS],
    ]);
    const table = (days: number | null, friends = false) =>
      rows("select place, name, points from rating($1, $2, $3)", [ANNA, days, friends]);
    expect(await table(7)).toEqual([
      { place: 1, name: "Борис", points: 70 },
      { place: 2, name: "Анна", points: 50 },
      { place: 3, name: "Денис", points: 0 },
    ]);
    expect((await table(null))[0]).toEqual({ place: 1, name: "Анна", points: 150 });
    expect((await table(7, true)).map(({ name }) => name)).toEqual(["Борис", "Анна"]);
    expect(await rows("select name, kind, days from streak_feed($1)", [DENYS])).toEqual([
      { name: "Анна", kind: "slots", days: 12 },
    ]);
  });
});

describe("совместные привычки", () => {
  const habit = async (user: string, name: string) => {
    const id = crypto.randomUUID();
    await db.query("insert into habits (id, user_id, name) values ($1, $2, $3)", [id, user, name]);
    return id;
  };
  const invite = (user: string, id: string, friend: string) =>
    one<string>("select invite_to_habit($1, $2, $3)", [user, id, friend]);
  const answer = (user: string, id: string, accept: boolean) =>
    one<string>("select answer_habit_invite($1, $2, $3, null)", [user, id, accept]);
  const partners = (user: string) =>
    rows("select name, done, streak from habit_partners($1, current_date)", [user]);

  it("зовут только друзей, принявший получает свою такую же привычку", async () => {
    await one("select add_friend($1, $2)", [CLARA, DENYS]);
    await one("select add_friend($1, $2)", [DENYS, CLARA]);
    const water = await habit(CLARA, "Вода");
    expect(await invite(CLARA, water, person(10))).toBe("missing");
    expect(await invite(DENYS, water, CLARA)).toBe("missing");
    expect(await invite(CLARA, water, DENYS)).toBe("ok");
    expect(await rows("select habit, name from habit_invites_of($1)", [DENYS])).toEqual([
      { habit: "Вода", name: "Клара" },
    ]);
    await db.query(
      "update habits set emoji = '💧', color = 'teal', part = 'morning', goal = 8, unit = 'стаканов', step = 2 where id = $1",
      [water],
    );
    expect(await rows("select habit from habit_invites_of($1)", [DENYS])).toEqual([
      { habit: "💧 Вода" },
    ]);
    expect(await partners(CLARA)).toEqual([]);
    expect(await answer(DENYS, water, true)).toBe("ok");
    expect(
      await rows(
        "select emoji, color, part, goal, unit, step from habits where user_id = $1 and name = 'Вода'",
        [DENYS],
      ),
    ).toEqual([{ emoji: "💧", color: "teal", part: null, goal: 8, unit: "стаканов", step: 2 }]);
    expect(await answer(DENYS, water, true)).toBe("missing");
    const own = await one<string>("select id from habits where user_id = $1 and name = 'Вода'", [
      DENYS,
    ]);
    await db.query(
      "insert into habit_logs (user_id, habit_id, day_date) values ($1, $2, current_date)",
      [DENYS, own],
    );
    expect(await partners(CLARA)).toEqual([{ name: "Денис", done: true, streak: 0 }]);
    expect(await partners(DENYS)).toEqual([{ name: "Клара", done: false, streak: 0 }]);
    expect(await invite(CLARA, water, DENYS)).toBe("ok");
    expect(await rows("select * from habit_invites_of($1)", [DENYS])).toEqual([]);
  });

  it("срок достаётся другу с его сегодня, а вышедший — нет", async () => {
    const [read, old] = [await habit(CLARA, "Чтение"), await habit(CLARA, "Старое")];
    await db.query(
      `update habits set starts_on = current_date - 10, ends_on = current_date + 20 where id = $1`,
      [read],
    );
    await db.query(
      `update habits set starts_on = current_date - 40, ends_on = current_date - 10 where id = $1`,
      [old],
    );
    for (const id of [read, old]) {
      await invite(CLARA, id, DENYS);
      expect(await answer(DENYS, id, true)).toBe("ok");
    }
    expect(
      await rows(
        `select habits.name, starts_on = (now() at time zone p.timezone - p.day_close_time::interval)::date as today,
           ends_on = current_date + 20 as same_end
         from habits join profiles p using (user_id)
         where user_id = $1 and habits.name in ('Чтение', 'Старое') order by habits.name`,
        [DENYS],
      ),
    ).toEqual([
      { name: "Старое", today: null, same_end: null },
      { name: "Чтение", today: true, same_end: true },
    ]);
  });

  it("отказ ничего не создаёт, а без дружбы друг друга не видно", async () => {
    const run = await habit(CLARA, "Бег");
    await invite(CLARA, run, DENYS);
    expect(await answer(DENYS, run, false)).toBe("ok");
    expect(
      await one("select count(*)::int from habits where user_id = $1 and name = 'Бег'", [DENYS]),
    ).toBe(0);
    await db.query("delete from friendships where user_id = any($1)", [[CLARA, DENYS]]);
    expect(await partners(CLARA)).toEqual([]);
    expect(await partners(DENYS)).toEqual([]);
  });
});

describe("удаление", () => {
  it("аккаунт удаляется вместе со всем, что у него было", async () => {
    const id = () => crypto.randomUUID();
    const [folder, list, task, habit] = [id(), id(), id(), id()];
    await db.exec(`
      insert into list_folders (id, user_id, title) values ('${folder}', '${ANNA}', 'Папка');
      insert into task_lists (id, user_id, title, folder_id) values ('${list}', '${ANNA}', 'Список', '${folder}');
      insert into focus_tasks (id, user_id, title, list_id) values ('${task}', '${ANNA}', 'Дело', '${list}');
      insert into focus_tasks (user_id, title, parent_id) values ('${ANNA}', 'Подзадача', '${task}');
      insert into focus_sessions (user_id, day_date, started_at, task_id) values ('${ANNA}', '2026-01-01', now(), '${task}');
      insert into habits (id, user_id, name) values ('${habit}', '${ANNA}', 'Вода');
      insert into habit_logs (user_id, habit_id, day_date) values ('${ANNA}', '${habit}', '2026-01-01');
      insert into blocks values ('${ANNA}', '${BORYS}'), ('${BORYS}', '${ANNA}');`);
    const own = await post(ANNA, "Моё");
    await one("select report_content($1, 'post', $2)", [CLARA, own.id]);
    await db.query("delete from auth.users where id = $1", [ANNA]);
    const tables = await rows(
      "select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id'",
    );
    expect(tables.length).toBeGreaterThan(20);
    for (const { table_name } of tables) {
      const left = await one(`select count(*)::int from "${table_name}" where user_id = $1`, [
        ANNA,
      ]);
      expect([table_name, left]).toEqual([table_name, 0]);
    }
    expect(await one("select count(*)::int from friendships where friend_id = $1", [ANNA])).toBe(0);
  });
});
