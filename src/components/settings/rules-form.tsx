"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { useAction } from "@/components/today/today-provider";
import { Segments } from "@/components/segments";
import { Switch } from "@/components/switch";
import { SettingGroup, SettingRow } from "./group";
import { formatDuration, parseDuration } from "@/lib/rules/duration";
import { DAY_GOAL_POINTS, PLAY_RATES, REWARD } from "@/lib/rules/points";
import type { ProfileSettings, RuleSettings } from "@/lib/rules/settings";

type Values = RuleSettings & ProfileSettings;
type NumberField = { [K in keyof Values]: Values[K] extends number ? K : never }[keyof Values];
type FlagField = { [K in keyof Values]: Values[K] extends boolean ? K : never }[keyof Values];

const LIMITS: { name: NumberField; label: string }[] = [
  {
    name: "weekday_limit_minutes",
    get label() {
      return t("Не больше в будни");
    },
  },
  {
    name: "weekend_limit_minutes",
    get label() {
      return t("Не больше в выходные");
    },
  },
];
const DETAILS: { name: NumberField; label: string }[] = [
  {
    name: "penalty_limit_minutes",
    get label() {
      return t("Если сон не отмечен или болеешь");
    },
  },
  {
    name: "emergency_limit_minutes",
    get label() {
      return t("Если открыть раньше");
    },
  },
  {
    name: "habit_bonus_minutes",
    get label() {
      return t("Бонус за все привычки");
    },
  },
];
const FLAGS: { name: FlagField; label: string }[] = [
  {
    name: "penalty_enabled",
    get label() {
      return t("Играть, даже если сон не отмечен");
    },
  },
  {
    name: "sick_day_grants_bank",
    get label() {
      return t("Играть, когда болеешь");
    },
  },
];
const HARD = REWARD.hard.bonus;

/**
 * Правила аккаунта двумя частями: games — время игр, time — когда начинается день и часовой
 * пояс. Сервер принимает всё вместе, поэтому другая часть уходит такой, какой была.
 */
export function RulesForm({ initial, part }: { initial: Values; part: "games" | "time" }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [status, setStatus] = useState<"same" | "changed" | "saved">("same");
  const [rate, setRate] = useState(initial.minutes_per_point);
  const [timeZone, setTimeZone] = useState(initial.timezone);
  const [flags, setFlags] = useState(
    Object.fromEntries(FLAGS.map(({ name }) => [name, initial[name]])) as Record<
      FlagField,
      boolean
    >,
  );
  const games = part === "games";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries([
      ...[...LIMITS, ...DETAILS].map(({ name }) => [
        name,
        games ? parseDuration(String(data.get(name))) : initial[name],
      ]),
      ...FLAGS.map(({ name }) => [name, flags[name]]),
      ["day_close_time", games ? initial.day_close_time.slice(0, 5) : data.get("day_close_time")],
      ["timezone", games ? initial.timezone : timeZone.trim()],
      ["minutes_per_point", rate],
    ]);
    if (!(await run("PUT", "/api/settings", body))) return;
    setStatus("saved");
    // Заранее загруженная копия этого экрана хранит старые значения.
    router.refresh();
  }

  const duration = ({ name, label }: { name: NumberField; label: string }) => (
    <SettingRow key={name} title={label} field>
      <DurationInput
        name={name}
        defaultMinutes={initial[name]}
        className="field w-24 shrink-0 py-1.5 text-right"
      />
    </SettingRow>
  );

  return (
    <form
      onSubmit={save}
      onChange={() => setStatus("changed")}
      aria-label={games ? t("Время игр") : t("День и часовой пояс")}
      className="flex flex-col gap-4"
    >
      {games ? (
        <SettingGroup title={t("Время игр")}>
          <SettingRow
            title={t("Задача на {0} очков даёт", HARD)}
            note={t(
              "Цель дня, {0} очков, — это {1} игры",
              DAY_GOAL_POINTS,
              formatDuration(rate * DAY_GOAL_POINTS),
            )}
          >
            <Segments
              label={t("Сколько игры даёт задача на {0} очков", HARD)}
              options={PLAY_RATES.map((item) => ({
                key: `${item}`,
                label: formatDuration(item * HARD),
              }))}
              value={`${rate}`}
              onChange={(key) => {
                setRate(Number(key));
                setStatus("changed");
              }}
            />
          </SettingRow>
          {LIMITS.map(duration)}
          {/* Свёрнутые поля остаются в форме и сохраняются вместе с остальными. */}
          <details className="row-line">
            <summary className="fold min-h-14 justify-between rounded-control px-3 font-semibold transition-colors hover:bg-foreground/5">
              {t("Болезнь, срыв сна и бонусы")}
            </summary>
            {DETAILS.map(duration)}
            {FLAGS.map(({ name, label }) => (
              <Switch
                key={name}
                label={label}
                checked={flags[name]}
                onChange={(on) => {
                  setFlags({ ...flags, [name]: on });
                  setStatus("changed");
                }}
              />
            ))}
          </details>
        </SettingGroup>
      ) : (
        <SettingGroup title={t("День")}>
          <SettingRow title={t("Новый день начинается в")} field>
            <input
              type="time"
              name="day_close_time"
              defaultValue={initial.day_close_time.slice(0, 5)}
              required
              className="field w-28 shrink-0 py-2 tabular-nums"
            />
          </SettingRow>
          <SettingRow title={t("Часовой пояс")} field>
            <input
              value={timeZone}
              onChange={(event) => setTimeZone(event.target.value)}
              autoComplete="off"
              required
              className="field w-44 py-2"
            />
          </SettingRow>
          <button
            type="button"
            onClick={() => {
              setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
              setStatus("changed");
            }}
            className="ml-auto block rounded-control px-3 py-2 text-sm font-bold text-primary transition-colors hover:bg-foreground/5 pointer-coarse:py-3"
          >
            {t("Как на этом устройстве")}
          </button>
        </SettingGroup>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {status !== "same" && (
        <button
          type="submit"
          disabled={pending || status === "saved"}
          className={`btn self-start px-6 ${status === "changed" ? "btn-primary" : ""}`}
        >
          {pending ? t("Сохраняем…") : status === "saved" ? t("Сохранено") : t("Сохранить")}
        </button>
      )}
    </form>
  );
}
