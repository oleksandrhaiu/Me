import { afterEach, beforeEach, expect, test, vi } from "vitest";

const calls = vi.hoisted(() => ({
  sent: [] as string[],
  closed: [] as string[],
}));
const ROWS: Record<string, string[]> = {
  profiles: ["push", "game", "focus", "quiet"],
  push_subscriptions: ["push", "push"],
  game_sessions: ["game"],
  focus_sessions: ["focus"],
};

vi.mock("@/lib/api", () => ({
  respond: async (handler: () => Promise<unknown>) => Response.json(await handler()),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => {
        const result = {
          data: ROWS[table].map((user_id) => ({ user_id })),
          error: null,
        };
        return Object.assign(Promise.resolve(result), {
          is: () => Promise.resolve(result),
        });
      },
    }),
  }),
}));
vi.mock("@/lib/today/context", () => ({
  unwrap: ({ data }: { data: unknown }) => data,
  loadContext: async (id: string) => void calls.closed.push(id),
}));
vi.mock("@/lib/today/notify", () => ({
  sendDueNotifications: async (id: string) => {
    calls.sent.push(id);
    if (id === "push") throw new Error("сбой у одного");
  },
}));

async function tick(time: string) {
  vi.setSystemTime(new Date(time));
  const { POST } = await import("@/app/api/cron/tick/route");
  await POST(
    new Request("http://me", {
      method: "POST",
      headers: { authorization: "Bearer key" },
    }),
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("CRON_SECRET", "key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  calls.sent.length = calls.closed.length = 0;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

test("каждую минуту — только те, кому есть что слать, и каждый один раз", async () => {
  await tick("2026-12-26T10:07:00Z");
  expect(calls).toEqual({ sent: ["push", "game", "focus"], closed: [] });
});

test("раз в 15 минут прошедшие дни закрываются и у остальных", async () => {
  await tick("2026-12-26T10:15:00Z");
  expect(calls).toEqual({ sent: ["push", "game", "focus"], closed: ["quiet"] });
});
