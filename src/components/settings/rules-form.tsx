"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { DurationInput } from "@/components/duration-input";
import { useAction } from "@/components/today/today-provider";
import { parseDuration } from "@/lib/rules/duration";
import type { ProfileSettings, RuleSettings } from "@/lib/rules/settings";

type Values = RuleSettings & ProfileSettings;
type NumberField = { [K in keyof Values]: Values[K] extends number ? K : never }[keyof Values];
type FlagField = { [K in keyof Values]: Values[K] extends boolean ? K : never }[keyof Values];

const LIMITS: { name: NumberField; label: string }[] = [
  { name: "weekday_limit_minutes", label: "В будни" },
  { name: "weekend_limit_minutes", label: "В выходные" },
];
const DETAILS: { name: NumberField; label: string }[] = [
  { name: "penalty_limit_minutes", label: "Если сон не отмечен или болеешь" },
  { name: "emergency_limit_minutes", label: "Если открыть раньше" },
  { name: "habit_bonus_minutes", label: "Бонус за все привычки" },
];
const FLAGS: { name: FlagField; label: string }[] = [
  { name: "penalty_enabled", label: "Играть, даже если сон не отмечен" },
  { name: "sick_day_grants_bank", label: "Играть, когда болеешь" },
];
const ROW = "flex items-center justify-between gap-4 text-sm";

export function RulesForm({ initial }: { initial: Values }) {
  const { run, pending, error } = useAction();
  const router = useRouter();
  const [status, setStatus] = useState<"same" | "changed" | "saved">("same");
  const [timeZone, setTimeZone] = useState(initial.timezone);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = Object.fromEntries([
      ...[...LIMITS, ...DETAILS].map(({ name }) => [name, parseDuration(String(data.get(name)))]),
      ...FLAGS.map(({ name }) => [name, data.has(name)]),
      ["day_close_time", data.get("day_close_time")],
      ["timezone", timeZone.trim()],
    ]);
    if (!(await run("PUT", "/api/settings", body))) return;
    setStatus("saved");
    // Заранее загруженная копия этого экрана хранит старые значения.
    router.refresh();
  }

  const duration = ({ name, label }: { name: NumberField; label: string }) => (
    <label key={name} className={ROW}>
      {label}
      <DurationInput
        name={name}
        defaultMinutes={initial[name]}
        className="field w-24 shrink-0 py-2 text-right font-mono"
      />
    </label>
  );

  return (
    <form
      onSubmit={save}
      onChange={() => setStatus("changed")}
      aria-label="Лимиты игр"
      className="card flex flex-col gap-4 p-6"
    >
      <h2 className="text-lg font-bold">Лимит игр в день</h2>
      {LIMITS.map(duration)}
      <details>
        <summary className="text-sm font-bold text-muted">Ещё настройки</summary>
        <div className="mt-4 flex flex-col gap-4">
          {FLAGS.map(({ name, label }) => (
            <label key={name} className={ROW}>
              {label}
              <input
                type="checkbox"
                name={name}
                defaultChecked={initial[name]}
                className="size-6 shrink-0 accent-primary"
              />
            </label>
          ))}
          {DETAILS.map(duration)}
          <label className={ROW}>
            Новый день начинается в
            <input
              type="time"
              name="day_close_time"
              defaultValue={initial.day_close_time.slice(0, 5)}
              required
              className="field w-28 shrink-0 py-2 font-mono"
            />
          </label>
          <label className={ROW}>
            Часовой пояс
            <input
              value={timeZone}
              onChange={(event) => setTimeZone(event.target.value)}
              autoComplete="off"
              required
              className="field max-w-48 py-2"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
              setStatus("changed");
            }}
            className="self-end text-sm font-bold text-primary"
          >
            Как на этом устройстве
          </button>
        </div>
      </details>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending || status !== "changed"}
        className={`btn py-3 ${status === "changed" ? "btn-primary" : ""}`}
      >
        {pending ? "Сохраняем…" : status === "saved" ? "Сохранено" : "Сохранить"}
      </button>
    </form>
  );
}
