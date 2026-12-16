"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useAction } from "@/components/today/today-provider";
import { DurationInput } from "@/components/duration-input";
import { parseDuration } from "@/lib/rules/duration";
import type { ProfileSettings, RuleSettings } from "@/lib/rules/settings";

const INPUT =
  "rounded-control border border-white/10 bg-background/60 px-3 py-2 font-mono text-base text-foreground tabular-nums outline-none focus-visible:border-primary";

type Values = RuleSettings & ProfileSettings;
type TimeField = { [K in keyof Values]: K extends `${string}_${"start" | "end" | "time"}` ? K : never }[keyof Values];
type NumberField = { [K in keyof Values]: Values[K] extends number ? K : never }[keyof Values];
type FlagField = { [K in keyof Values]: Values[K] extends boolean ? K : never }[keyof Values];

const WINDOWS: { label: string; start: TimeField; end: TimeField }[] = [
  { label: "Отбой в будни", start: "weekday_bed_start", end: "weekday_bed_end" },
  { label: "Подъём в будни", start: "weekday_wake_start", end: "weekday_wake_end" },
  { label: "Отбой в выходные", start: "weekend_bed_start", end: "weekend_bed_end" },
  { label: "Подъём в выходные", start: "weekend_wake_start", end: "weekend_wake_end" },
];

const NUMBERS: { name: NumberField; label: string }[] = [
  { name: "min_sleep_minutes", label: "Цель сна" },
  { name: "weekday_limit_minutes", label: "Игры в будни" },
  { name: "weekend_limit_minutes", label: "Игры в выходные" },
  { name: "penalty_limit_minutes", label: "Штрафной сеанс" },
  { name: "emergency_limit_minutes", label: "Экстренный сеанс" },
  { name: "habit_bonus_minutes", label: "Бонус за все привычки" },
];

const FLAGS: { name: FlagField; label: string }[] = [
  { name: "penalty_enabled", label: "После срыва сна штрафной сеанс вместо полного запрета" },
  { name: "sick_day_grants_bank", label: "На больничном можно играть" },
];

export function RulesForm({ initial }: { initial: Values }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [timeZone, setTimeZone] = useState(initial.timezone);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const times = WINDOWS.flatMap(({ start, end }) => [start, end]);
    const body = Object.fromEntries([
      ...times.map((name) => [name, data.get(name)]),
      ...NUMBERS.map(({ name }) => [name, parseDuration(String(data.get(name)))]),
      ...FLAGS.map(({ name }) => [name, data.has(name)]),
      ["day_close_time", data.get("day_close_time")],
      ["timezone", timeZone.trim()],
      ["urge_plan", data.get("urge_plan")],
    ]);
    if (!(await run("PUT", "/api/settings", body))) return;
    setSaved(true);
    // Заранее загруженная копия этого экрана хранит старые значения.
    router.refresh();
  }

  const time = (name: TimeField, label: string) => (
    <input
      type="time"
      name={name}
      aria-label={label}
      defaultValue={initial[name].slice(0, 5)}
      required
      className={INPUT}
    />
  );

  return (
    <form
      onSubmit={save}
      onChange={() => setSaved(false)}
      aria-label="Правила"
      className="card flex flex-col gap-6 p-6"
    >
      <h2 className="text-lg font-bold">Правила</h2>

      <div className="flex flex-col gap-4">
        {WINDOWS.map(({ label, start, end }) => (
          <div key={start} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-muted">{label}</p>
            <div className="flex items-center gap-2">
              {time(start, `${label}, начало`)}
              <span aria-hidden>–</span>
              {time(end, `${label}, конец`)}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {NUMBERS.map(({ name, label }) => (
          <label key={name} className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-muted">{label}</span>
            <DurationInput
              name={name}
              defaultMinutes={initial[name]}
              className={`${INPUT} w-24 text-right`}
            />
          </label>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {FLAGS.map(({ name, label }) => (
          <label key={name} className="flex items-center justify-between gap-4">
            <span className="text-sm font-semibold text-muted">{label}</span>
            <input
              type="checkbox"
              name={name}
              defaultChecked={initial[name]}
              className="size-6 shrink-0 accent-primary"
            />
          </label>
        ))}
      </div>

      <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
        Если тянет играть, то я…
        <input
          name="urge_plan"
          defaultValue={initial.urge_plan}
          maxLength={200}
          placeholder="выйду пройтись на 10 минут"
          className="field font-normal"
        />
      </label>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-semibold text-muted">День закрывается в</span>
          {time("day_close_time", "Время закрытия дня")}
        </div>
        <label className="flex flex-col gap-2 text-sm font-semibold text-muted">
          Часовой пояс
          <input
            value={timeZone}
            onChange={(event) => setTimeZone(event.target.value)}
            autoComplete="off"
            required
            className={INPUT}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
            setSaved(false);
          }}
          className="self-start text-sm font-bold text-primary"
        >
          Взять с этого устройства
        </button>
      </div>

      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary py-3"
      >
        {pending ? "Сохраняем…" : saved ? "✓ Сохранено" : "Сохранить"}
      </button>
    </form>
  );
}
