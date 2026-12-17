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
const send = (from: string, to: string, text = "Привет", id = crypto.randomUUID()) =>
  one<string>("select send_message($1, $2, $3, $4, null)", [from, to, id, text]);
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
  for (let number = 10; number < 35; number++) await add(person(number), { name: `Гость ${number}` });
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
    for (const call of [`feed('${ANNA}')`, `messages_with('${ANNA}', '${CLARA}')`, `people('${ANNA}')`]) {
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
    for (let count = 0; count < 10; count++) expect((await post(DENYS, `${count}`)).status).toBe("ok");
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
    expect(await rows("select likes, liked, comments from feed($1, null, null, $2)", [CLARA, id])).toEqual([
      { likes: 1, liked: true, comments: 2 },
    ]);

    await db.query("insert into blocks values ($1, $2)", [ANNA, BORYS]);
    expect(await feed(ANNA)).toEqual(["Пробежка"]);
    expect(await feed(BORYS)).toEqual(["Чтение"]);
    expect(await comment(BORYS)).toBe("missing");
    expect(await rows("select author_name from comments_of($1, $2)", [ANNA, id])).toEqual([
      { author_name: "Клара" },
    ]);
    expect(await rows("select * from comments_of($1, $2)", [BORYS, id])).toEqual([]);
    expect(await one("select shared_item($1, 'post', $2)", [BORYS, id])).toBeNull();

    const found = async (viewer: string, query: string) =>
      (await rows("select name, blocked from people($1, $2)", [viewer, query]));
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

describe("сообщения", () => {
  it("видны только двоим, счётчик сбрасывается чтением", async () => {
    const id = crypto.randomUUID();
    expect(await send(ANNA, BORYS, "Секрет", id)).toBe("first");
    expect(await send(ANNA, BORYS, "Ещё")).toBe("ok");
    expect(await send(ANNA, ANNA)).toBe("missing");
    expect(await one("select unread_messages($1)", [BORYS])).toBe(2);
    expect(await rows("select peer_name, text, mine, unread from conversations($1)", [BORYS])).toEqual([
      { peer_name: "Анна", text: "Ещё", mine: false, unread: 2 },
    ]);
    expect(await rows("select * from conversations($1)", [CLARA])).toEqual([]);
    expect(await rows("select * from messages_with($1, $2)", [CLARA, ANNA])).toEqual([]);
    expect(await one("select report_content($1, 'message', $2)", [CLARA, id])).toBe("missing");
    expect(
      (await rows("select mine, text from messages_with($1, $2)", [BORYS, ANNA])).map(({ text }) => text),
    ).toEqual(["Секрет", "Ещё"]);
  });

  it("после блокировки переписки нет и написать нельзя", async () => {
    await db.query("insert into blocks values ($1, $2)", [BORYS, ANNA]);
    expect(await send(ANNA, BORYS)).toBe("missing");
    expect(await one("select unread_messages($1)", [BORYS])).toBe(0);
    expect(await rows("select * from messages_with($1, $2)", [ANNA, BORYS])).toEqual([]);
    await db.query("delete from blocks");
  });

  it("новым людям — не больше двадцати в день, отвечать можно", async () => {
    for (let number = 10; number < 30; number++) expect(await send(CLARA, person(number))).toBe("first");
    expect(await send(CLARA, person(30))).toBe("strangers");
    expect(await send(CLARA, person(10))).toBe("ok");
    await send(person(31), CLARA);
    expect(await send(CLARA, person(31))).toBe("first");
  });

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
      const left = await one(`select count(*)::int from "${table_name}" where user_id = $1`, [ANNA]);
      expect([table_name, left]).toEqual([table_name, 0]);
    }
    expect(await one("select count(*)::int from messages where recipient_id = $1", [ANNA])).toBe(0);
  });
});
