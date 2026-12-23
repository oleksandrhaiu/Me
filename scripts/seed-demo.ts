/**
 * Демо-аккаунт на английском: шесть недель истории, списки, привычки, друзья и совместная привычка.
 * Запуск: npm run seed:demo. Пишет в базу из .env.local. Пароли случайные, их печатает в конце;
 * свои можно задать: DEMO_PASSWORD и FRIENDS_PASSWORD (у четырёх друзей он общий).
 *
 * Сами пишем только то, что сделал бы человек: сон, дела, фокус, отметки, игры. Очки, стрики
 * и банк выходного считает логика приложения, закрывая прошедшие дни. Повторный запуск
 * удаляет свои прошлые демо-аккаунты (по метке в user_metadata) и создаёт всё заново.
 */
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "vitest";
import { addDays, dayDateAt, isWeekend, zonedInstant } from "@/lib/rules/time";
import { isHabitDay, scheduleOf, type Schedule } from "@/lib/rules/habit-days";
import { parseAnswers } from "@/lib/rules/sleep-plan";
import type { ListColor } from "@/lib/rules/list-color";
import type { TablesInsert } from "@/lib/supabase/database.types";

for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const match = line.match(/^([A-Z_]+)=(.*)$/);
  if (match) process.env[match[1]] ??= match[2].replace(/^"|"$/g, "");
}

const SEED = "kunzite-demo";
const ZONE = "Europe/Kyiv";
const DAYS = 42;
const NOW = new Date();
const TODAY = dayDateAt(NOW, ZONE, "04:00");
const START = addDays(TODAY, -DAYS);
const PAST = Array.from({ length: DAYS }, (_, i) => addDays(START, i));

const PEOPLE = [
  {
    key: "demo",
    email: "demo@example.com",
    name: "Demo",
    emoji: "💎",
    bio: "Product designer. Work first, then Dota",
  },
  {
    key: "marko",
    email: "demo-marko@example.com",
    name: "Marco",
    emoji: "🐺",
    bio: "Junior developer, one LeetCode a day",
  },
  {
    key: "nika",
    email: "demo-nika@example.com",
    name: "Nika",
    emoji: "🌿",
    bio: "Illustrator, up before the sun",
  },
  {
    key: "timur",
    email: "demo-timur@example.com",
    name: "Tim",
    emoji: "⚡",
    bio: "Third year, exams until January",
  },
  {
    key: "olya",
    email: "demo-olya@example.com",
    name: "Olivia",
    emoji: "🌙",
    bio: "Night owl, moving bedtime 15 minutes at a time",
  },
] as const;
type Key = (typeof PEOPLE)[number]["key"];

// Один и тот же набор случайностей при каждом запуске.
let seed = 20261222;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};
const chance = (p: number) => rand() < p;
const between = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
const pick = <T>(items: readonly T[]) => items[Math.floor(rand() * items.length)];

const hm = (h: number, m: number) => h * 60 + m;
/** Минуты от полуночи дня по Киеву; больше суток — уже следующий день. */
const at = (day: string, minutes: number) => {
  const date = addDays(day, Math.floor(minutes / 1440));
  const rest = minutes % 1440;
  const time = `${String(Math.floor(rest / 60)).padStart(2, "0")}:${String(rest % 60).padStart(2, "0")}`;
  return zonedInstant(date, time, ZONE).toISOString();
};
/** Сегодняшнее событие, время которого ещё не пришло, не записываем. */
const happened = (day: string, minutes: number) => Date.parse(at(day, minutes)) <= NOW.getTime();

type Habit = { id: string; p: number; schedule: Schedule; link?: "wake" | "sleep" };
type Task = TablesInsert<"focus_tasks">;

test("seed demo", { timeout: 600_000 }, async () => {
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { loadContext } = await import("@/lib/today/context");
  const { getTodayState } = await import("@/lib/today/state");
  const { getStandings } = await import("@/lib/people/people");
  const db = createAdminClient();
  // Ответ без ошибки: у supabase-js это отдельный вариант объединения.
  const ok = <R extends { data: unknown; error: unknown }>({ data, error }: R) => {
    if (error) throw new Error(JSON.stringify(error));
    return data as Extract<R, { error: null }>["data"];
  };

  // --- аккаунты -------------------------------------------------------------
  const existing = ok(await db.auth.admin.listUsers({ perPage: 1000 })).users;
  for (const person of PEOPLE) {
    const found = existing.find((user) => user.email === person.email);
    if (!found) continue;
    if (found.user_metadata?.seed !== SEED)
      throw new Error(`${person.email} занят не демо-аккаунтом`);
    ok(await db.auth.admin.deleteUser(found.id));
  }

  const password = process.env.DEMO_PASSWORD || `Gloria-${randomBytes(6).toString("base64url")}`;
  const friendsPassword =
    process.env.FRIENDS_PASSWORD || `Friends-${randomBytes(6).toString("base64url")}`;
  const ids = {} as Record<Key, string>;
  for (const person of PEOPLE) {
    const { user } = ok(
      await db.auth.admin.createUser({
        email: person.email,
        password: person.key === "demo" ? password : friendsPassword,
        email_confirm: true,
        user_metadata: { nick: person.name, emoji: person.emoji, seed: SEED },
      }),
    );
    ids[person.key] = user!.id;
    ok(
      await db
        .from("profiles")
        .update({
          name: person.name,
          emoji: person.emoji,
          bio: person.bio,
          locale: "en",
          timezone: ZONE,
          created_at: at(START, hm(10, 0)),
        })
        .eq("user_id", user!.id),
    );
    ok(
      await db
        .from("settings")
        .update({ sleep_tuned: true, points_mode: "points" })
        .eq("user_id", user!.id),
    );
  }
  const demo = ids.demo;
  ok(
    await db
      .from("settings")
      .update({
        favorite_games: ["Dota 2", "Baldur's Gate 3", "Stardew Valley"],
        minutes_per_point: 2,
        day_plan: 40,
        // Ответы теста сна; график по умолчанию, 23:30–07:30, уже стоит на цели.
        sleep_plan: {
          answers: parseAnswers({
            age: "adult",
            work: "10:00",
            prepare: 60,
            wake: "07:30",
            weekday: { bed: "23:30", wake: "07:30" },
            free: { bed: "00:30", wake: "08:45" },
            uneven: null,
            latency: 15,
            feel: "okay",
            troubles: ["phone", "coffee"],
          }),
          target: null,
        } as unknown as TablesInsert<"settings">["sleep_plan"],
      })
      .eq("user_id", demo),
  );

  // --- друзья ---------------------------------------------------------------
  for (const friend of [ids.marko, ids.nika, ids.timur]) {
    ok(await db.rpc("add_friend", { p_user: demo, p_friend: friend }));
    ok(await db.rpc("add_friend", { p_user: friend, p_friend: demo }));
  }
  // Оля только позвала в друзья: входящая заявка.
  ok(await db.rpc("add_friend", { p_user: ids.olya, p_friend: demo }));

  // --- списки и пресеты -----------------------------------------------------
  const folder = ok(
    await db
      .from("list_folders")
      .insert({ user_id: demo, title: "Work", color: "blue" })
      .select()
      .single(),
  )!;
  const list = async (title: string, color: ListColor, folder_id: string | null = null) =>
    ok(
      await db
        .from("task_lists")
        .insert({ user_id: demo, title, color, folder_id })
        .select()
        .single(),
    )!.id;
  const lists = {
    app: await list("Travel app", "violet", folder.id),
    meetings: await list("Meetings", "teal", folder.id),
    home: await list("Home", "green"),
    study: await list("Study", "amber"),
    holidays: await list("Holidays", "coral"),
  };
  ok(
    await db.from("focus_presets").insert([
      { user_id: demo, title: "Pomodoro", minutes: 25 },
      { user_id: demo, title: "Deep work", minutes: 50 },
      { user_id: demo, title: "Spanish", minutes: 15 },
    ]),
  );

  // --- привычки -------------------------------------------------------------
  const habit = async (
    user: string,
    name: string,
    sort_order: number,
    p: number,
    extra: {
      schedule?: Schedule;
      link?: "wake" | "sleep";
      active?: boolean;
      remind_at?: string;
    } = {},
  ): Promise<Habit> => {
    const schedule = extra.schedule ?? null;
    const days = Array.isArray(schedule);
    const row = ok(
      await db
        .from("habits")
        .insert({
          user_id: user,
          name,
          sort_order,
          weekdays: days ? schedule : null,
          schedule: days ? null : (schedule as TablesInsert<"habits">["schedule"]),
          remind_at: extra.remind_at ?? null,
          link: extra.link ?? null,
          active: extra.active ?? true,
          created_at: at(START, hm(9, 0)),
        })
        .select()
        .single(),
    )!;
    return { id: row.id, p, schedule: scheduleOf(row), link: extra.link };
  };

  const demoHabits = [
    await habit(demo, "Wake up on time", 0, 0, { link: "wake" }),
    await habit(demo, "Sleep schedule", 1, 0, { link: "sleep" }),
    // Раз в два дня, и сегодня как раз такой день.
    await habit(demo, "Strength training", 2, 0.85, {
      schedule: { every: 2, start: START },
      remind_at: "18:30",
    }),
    await habit(demo, "Read before bed", 3, 0.7, { remind_at: "22:45" }),
    await habit(demo, "Spanish, 15 minutes", 4, 0.85, { schedule: [1, 2, 3, 4, 5] }),
  ];
  const shower = await habit(demo, "Cold shower", 6, 0.4, { active: false });

  // Совместная: Демо зовёт Марко и Нику, оба принимают.
  const together = await habit(demo, "No phone before 9 am", 5, 0.75);
  const joined: Record<string, Habit> = {};
  for (const [friend, p] of [
    [ids.marko, 0.6],
    [ids.nika, 0.9],
  ] as const) {
    ok(await db.rpc("invite_to_habit", { p_user: demo, p_habit: together.id, p_friend: friend }));
    const id = randomUUID();
    ok(
      await db.rpc("answer_habit_invite", {
        p_user: friend,
        p_habit: together.id,
        p_accept: true,
        p_new: id,
      }),
    );
    ok(
      await db
        .from("habits")
        .update({ created_at: at(START, hm(9, 0)) })
        .eq("id", id),
    );
    joined[friend] = { id, p, schedule: null };
  }
  // Тимур зовёт в свою пробежку — приглашение ждёт ответа.
  const run = await habit(ids.timur, "3 km run", 0, 0.5, { schedule: [1, 3, 5] });
  ok(await db.rpc("invite_to_habit", { p_user: ids.timur, p_habit: run.id, p_friend: demo }));

  // --- история --------------------------------------------------------------
  const sleepLogs: TablesInsert<"sleep_logs">[] = [];
  const habitLogs: TablesInsert<"habit_logs">[] = [];
  const tasks: Task[] = [];
  const sessions: TablesInsert<"focus_sessions">[] = [];

  const sleep = (user: string, day: string, good: boolean) => {
    const late = isWeekend(day) ? 60 : 0;
    const bed = good ? hm(23, between(0, 50)) + late / 2 : hm(25, between(20, 50));
    const wake = good ? hm(7, between(0, 50)) + late : hm(9, between(0, 30)) + late;
    const bedtime_at = at(addDays(day, -1), bed);
    if (!happened(day, wake)) {
      sleepLogs.push({ user_id: user, day_date: day, bedtime_at, source: "button" });
      return;
    }
    const wake_at = at(day, wake);
    sleepLogs.push({
      user_id: user,
      day_date: day,
      bedtime_at,
      wake_at,
      source: "button",
      status: good ? "ok" : "failed",
      duration_minutes: Math.round((Date.parse(wake_at) - Date.parse(bedtime_at)) / 60_000),
    });
  };

  const mark = (user: string, habit: Habit, day: string, minute: number) => {
    if (happened(day, minute)) {
      habitLogs.push({
        user_id: user,
        habit_id: habit.id,
        day_date: day,
        done_at: at(day, minute),
      });
    }
  };
  const markDay = (user: string, habits: Habit[], day: string, slept: boolean, scale = 1) => {
    for (const habit of habits) {
      if (!isHabitDay(habit.schedule, day)) continue;
      const done = habit.link ? slept : chance(habit.p * scale);
      if (done) mark(user, habit, day, habit.link ? hm(8, 0) : hm(between(8, 21), between(0, 59)));
    }
  };

  const focus = (
    user: string,
    day: string,
    task: string | null,
    start: number,
    minutes: number,
    record: { manual: boolean; title: string } | null = null,
  ) => {
    if (!happened(day, start + minutes)) return;
    sessions.push({
      user_id: user,
      day_date: day,
      task_id: task,
      title: record?.title ?? null,
      manual: record?.manual ?? false,
      planned_minutes: Math.min(180, Math.ceil(minutes / 5) * 5),
      started_at: at(day, start),
      ended_at: at(day, start + minutes),
      active_seconds: minutes * 60,
    });
  };

  /** Дело, сделанное в minute. Если это время ещё не пришло, дело остаётся открытым. */
  const task = (row: Omit<Task, "id">, doneAt: number | null = null) => {
    const id = randomUUID();
    const done = doneAt !== null && row.day_date && happened(row.day_date, doneAt);
    tasks.push({
      id,
      priority: 0,
      created_at: at(addDays(row.day_date ?? TODAY, -1), hm(21, 0)),
      ...row,
      ...(done
        ? { status: "done", done_at: at(row.day_date!, doneAt), done_from: row.day_date }
        : { status: "open", felt: null }),
    });
    return id;
  };

  const WORK = [
    ["Design the booking screen", "hard", lists.app],
    ["Prototype the trip timeline", "hard", lists.app],
    ["Clean up the icon set", "medium", lists.app],
    ["Review pull requests", "medium", lists.app],
    ["Write release notes", "medium", lists.app],
    ["Test the app on Android", "easy", lists.app],
    ["Draft empty states with AI", "light", lists.app],
    ["Answer support emails", "easy", null],
    ["Design sync", "easy", lists.meetings],
    ["User interview", "medium", lists.meetings],
    ["Motion design lesson", "medium", lists.study],
    ["Spanish grammar exercises", "medium", lists.study],
    ["Review flashcards", "light", lists.study],
    ["Clean the kitchen", "easy", lists.home],
    ["Cook for two days", "easy", lists.home],
    ["Do the laundry", "none", lists.home],
    ["Take out the recycling", "none", lists.home],
  ] as const;
  const GAMES = ["Dota 2", "Dota 2", "Baldur's Gate 3", "Stardew Valley", "Hades II"];

  const SICK = [addDays(TODAY, -24), addDays(TODAY, -23)];
  const GRACE = addDays(TODAY, -16);
  const EMERGENCY = addDays(TODAY, -30);
  const plays: { day: string; minutes: number; game: string }[] = [];

  for (const day of PAST) {
    const sick = SICK.includes(day);
    const good = day === GRACE || day === EMERGENCY ? false : sick || chance(0.86);
    sleep(demo, day, good);
    markDay(demo, [...demoHabits, together], day, good, sick ? 0.2 : 1);
    if (day < addDays(TODAY, -10)) markDay(demo, [shower], day, false);

    if (sick) {
      task({ user_id: demo, day_date: day, title: "Take medicine", difficulty: "none" }, hm(10, 0));
      continue;
    }
    let hard = 0;
    let clock = hm(9, 30);
    const used = new Set<string>();
    const count = isWeekend(day) ? between(1, 3) : between(3, 5);
    for (let i = 0; i < count; i++) {
      const [title, difficulty, list_id] = pick(WORK);
      if (used.has(title) || (difficulty === "hard" && hard >= 2)) continue;
      used.add(title);
      if (difficulty === "hard") hard++;
      const minutes =
        difficulty === "hard"
          ? between(35, 75)
          : difficulty === "medium" && chance(0.7)
            ? between(20, 45)
            : 0;
      const id = task(
        {
          user_id: demo,
          day_date: day,
          title,
          difficulty,
          list_id,
          felt: minutes ? pick(["easy", "medium", "hard"]) : null,
        },
        clock + minutes + 5,
      );
      if (minutes) focus(demo, day, id, clock, minutes);
      clock += minutes + between(20, 60);
    }
    if (chance(0.25)) focus(demo, day, null, hm(16, 0), between(15, 30));
    if (chance(0.6) || day === EMERGENCY)
      plays.push({ day, minutes: between(25, 90), game: pick(GAMES) });
  }
  // Запись вручную: в истории есть, очков не даёт.
  focus(demo, addDays(TODAY, -3), null, hm(19, 0), 40, {
    manual: true,
    title: "Sketching on the train",
  });

  // Друзья попроще: сон, привычки и пара дел в день. Тимур пропал два дня назад.
  const friends = [
    {
      user: ids.marko,
      habits: [await habit(ids.marko, "One LeetCode problem", 0, 0.7), joined[ids.marko]],
      active: 0.8,
      sleep: 0.7,
      until: TODAY,
    },
    {
      user: ids.nika,
      habits: [await habit(ids.nika, "Morning run", 0, 0.9), joined[ids.nika]],
      active: 1,
      sleep: 0.95,
      until: TODAY,
    },
    { user: ids.timur, habits: [run], active: 0.6, sleep: 0.5, until: addDays(TODAY, -3) },
    {
      user: ids.olya,
      habits: [await habit(ids.olya, "In bed before midnight", 0, 0.5)],
      active: 0.7,
      sleep: 0.5,
      until: TODAY,
    },
  ];
  for (const plan of friends) {
    for (const day of [...PAST, TODAY]) {
      if (day > plan.until || (day !== TODAY && !chance(plan.active))) continue;
      const good = chance(plan.sleep);
      sleep(plan.user, day, good);
      markDay(plan.user, plan.habits, day, good);
      const hard = pick(["medium", "hard"]);
      const id = task(
        { user_id: plan.user, day_date: day, title: "Task", difficulty: hard },
        hm(11, 0) + 50,
      );
      focus(plan.user, day, id, hm(10, 0), between(30, 50));
      task(
        { user_id: plan.user, day_date: day, title: "Small thing", difficulty: "easy" },
        hm(9, 30),
      );
    }
  }

  // --- сегодня у Демо -------------------------------------------------------
  sleep(demo, TODAY, true);
  for (const habit of [...demoHabits.slice(0, 3), together]) mark(demo, habit, TODAY, hm(8, 10));
  const day = (
    row: Omit<Task, "id" | "user_id" | "title">,
    title: string,
    doneAt: number | null = null,
  ) => task({ user_id: demo, day_date: TODAY, difficulty: "medium", title, ...row }, doneAt);

  day({ difficulty: "easy" }, "Answer support emails", hm(9, 40));
  const icons = day({ list_id: lists.app, felt: "medium" }, "Clean up the icon set", hm(11, 5));
  focus(demo, TODAY, icons, hm(10, 20), 40);
  const launch = day(
    {
      difficulty: "hard",
      priority: 3,
      pinned: true,
      list_id: lists.app,
      due_time: "17:00",
      remind_minutes: 15,
      tags: ["launch"],
      note: [
        "# Travel app 2.0",
        "Ship before the holidays. **One idea per screen**, no feature tour.",
        "## Left to do",
        "- [x] Pick five screenshots",
        "- [ ] Shorten the description to *two sentences*",
        "- [ ] Check the `2.0.0` build on an old phone",
        "- [ ] ~~Record a video~~ next release",
        "> People open the page for ten seconds. Show the map first.",
      ].join("\n"),
    },
    "Prepare the store page for launch",
  );
  focus(demo, TODAY, launch, hm(12, 0), 35);
  day(
    { parent_id: launch, list_id: lists.app, difficulty: "easy" },
    "Pick five screenshots",
    hm(12, 30),
  );
  day({ parent_id: launch, list_id: lists.app }, "Write a short description");
  day(
    { parent_id: launch, list_id: lists.app, difficulty: "light" },
    "Check the build on an old phone",
  );
  day({ list_id: lists.study, priority: 2, due_time: "18:00" }, "Motion design lesson");
  day(
    { difficulty: "none", due_time: "19:30", remind_minutes: 0, tags: ["calls"] },
    "Call grandma",
  );
  day({ difficulty: "light", repeat: "daily", list_id: lists.study }, "Review flashcards");
  day(
    {
      difficulty: "none",
      list_id: lists.home,
      tags: ["errands"],
      note: "- [ ] oat milk\n- [ ] eggs\n- [ ] tangerines\n- [ ] coffee beans",
    },
    "Buy groceries",
  );
  // Одно просроченное: дата в прошлом, дело сверху «Сегодня», дата красная.
  day(
    {
      day_date: addDays(TODAY, -1),
      difficulty: "easy",
      priority: 3,
      list_id: lists.meetings,
      tags: ["errands"],
    },
    "Send the invoice for December",
  );
  // На ближайшие дни.
  day(
    { day_date: addDays(TODAY, 1), list_id: lists.holidays, tags: ["errands"] },
    "Pick up the parcels",
  );
  day(
    { day_date: addDays(TODAY, 1), difficulty: "none", repeat: "weekly", list_id: lists.home },
    "Water the plants",
  );
  day(
    {
      day_date: addDays(TODAY, 2),
      difficulty: "easy",
      list_id: lists.meetings,
      due_time: "15:00",
      remind_minutes: 30,
    },
    "Year review with the team",
  );
  day(
    { day_date: addDays(TODAY, 3), difficulty: "none", repeat: "monthly", list_id: lists.home },
    "Pay the internet bill",
  );
  day(
    {
      day_date: addDays(TODAY, 5),
      difficulty: "hard",
      priority: 3,
      list_id: lists.study,
      due_time: "10:00",
      remind_minutes: 1440,
    },
    "Spanish B1 mock exam",
  );
  const party = day(
    {
      day_date: addDays(TODAY, 8),
      difficulty: "easy",
      list_id: lists.holidays,
      note: "Eight people, two of them vegetarian.",
    },
    "Plan the dinner with friends",
  );
  day(
    { day_date: addDays(TODAY, 8), parent_id: party, list_id: lists.holidays, difficulty: "none" },
    "Agree on the menu",
  );
  day(
    { day_date: addDays(TODAY, 8), parent_id: party, list_id: lists.holidays, difficulty: "none" },
    "Make a playlist",
  );
  // Без даты: «Входящие» и списки.
  day({ day_date: null, difficulty: "none" }, "Idea: map of places I want to draw");
  day({ day_date: null, difficulty: "easy" }, "Choose a new desk lamp");
  day({ day_date: null, priority: 1 }, "Update the portfolio");
  day({ day_date: null, difficulty: "easy", list_id: lists.study }, "Read “Refactoring UI” again");
  day({ day_date: null, list_id: lists.study }, "Try variable fonts");
  day(
    { day_date: null, difficulty: "hard", list_id: lists.app, priority: 2 },
    "Rethink onboarding",
  );
  day({ day_date: null, list_id: lists.app }, "Offline maps: collect examples");
  day({ day_date: null, difficulty: "easy", list_id: lists.home }, "Fix the squeaky door");
  day({ day_date: null, difficulty: "none", list_id: lists.holidays }, "Gift ideas for Nika");
  day({ day_date: null, archived_at: at(addDays(TODAY, -5), hm(20, 0)) }, "Old moving checklist");

  // --- запись ---------------------------------------------------------------
  // defaultToNull: false — пропущенные поля получают значения по умолчанию из базы.
  const insert = async <T extends "sleep_logs" | "habit_logs" | "focus_tasks" | "focus_sessions">(
    table: T,
    rows: TablesInsert<T>[],
  ) => {
    for (let i = 0; i < rows.length; i += 500) {
      ok(await db.from(table).insert(rows.slice(i, i + 500) as never, { defaultToNull: false }));
    }
  };
  // Главные дела раньше подзадач.
  tasks.sort((a, b) => Number(Boolean(a.parent_id)) - Number(Boolean(b.parent_id)));
  await insert("sleep_logs", sleepLogs);
  await insert("habit_logs", habitLogs);
  await insert("focus_tasks", tasks);
  await insert("focus_sessions", sessions);

  for (const { day, minutes, game } of plays) {
    const bank = ok(
      await db
        .from("game_bank")
        .insert({
          user_id: demo,
          day_date: day,
          granted_minutes: Math.max(minutes, 90),
          used_minutes: minutes,
          source: day === EMERGENCY ? "emergency" : "normal",
        })
        .select()
        .single(),
    )!;
    const start = hm(between(19, 21), between(0, 59));
    ok(
      await db.from("game_sessions").insert({
        user_id: demo,
        bank_id: bank.id,
        started_at: at(day, start),
        ended_at: at(day, start + minutes),
        planned_minutes: minutes,
        ended_reason: chance(0.7) ? "manual" : "timer",
        game,
        urge: between(3, 7),
        mood_after: between(3, 5),
        stopped_in_time: chance(0.9),
      }),
    );
  }

  ok(
    await db.from("days").upsert(
      SICK.map((day_date) => ({ user_id: demo, day_date, mode: "sick" })),
      { onConflict: "user_id,day_date" },
    ),
  );
  ok(
    await db.from("grace_days").insert({
      user_id: demo,
      day_date: GRACE,
      month: `${GRACE.slice(0, 7)}-01`,
      used_for: "sleep",
    }),
  );
  ok(
    await db.from("emergency_unlocks").insert({
      user_id: demo,
      day_date: EMERGENCY,
      at: at(EMERGENCY, hm(19, 30)),
      reason: "Raid with friends, planned a week ago",
      granted_minutes: 60,
      cost_bank_minutes: 15,
    }),
  );

  // --- прошедшие дни закрывает приложение -----------------------------------
  for (const user of Object.values(ids)) await loadContext(user);

  const { points, gate } = await getTodayState(await loadContext(demo));
  const out = (line: string) => process.stdout.write(`${line}\n`);
  out(`\nСегодня ${TODAY}: ${points.total} очков, игры ${gate.status}`);
  for (const row of await getStandings(demo)) {
    out(
      `${row.name}: задач за неделю ${row.tasks?.week ?? "—"}, очков ${row.points?.week ?? "—"}, стрик ${row.streak}`,
    );
  }
  out(`\nВход: demo@example.com / ${password}`);
  out(`Друзья: demo-marko@, demo-nika@, demo-timur@, demo-olya@example.com / ${friendsPassword}\n`);
});
