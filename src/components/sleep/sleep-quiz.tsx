"use client";

import { t } from "@/lib/i18n";
import { useState, type FormEvent, type ReactNode } from "react";
import { Modal } from "@/components/modal";
import { formatDuration, formatTime } from "@/components/today/format";
import { useAction, useToday } from "@/components/today/today-provider";
import { RuleError } from "@/lib/rules/error";
import {
  AGES,
  MORNINGS,
  type Age,
  type Morning,
  type SleepSchedule,
  type SleepTimes,
} from "@/lib/rules/schedule";
import {
  buildPlan,
  TROUBLES,
  wakeBy,
  type BuiltPlan,
  type SleepAnswers,
  type Trouble,
} from "@/lib/rules/sleep-plan";

const TROUBLE_NAMES: Record<Trouble, () => string> = {
  asleep: () => t("Долго не могу уснуть"),
  night: () => t("Просыпаюсь ночью"),
  wake: () => t("Тяжело встаю"),
  phone: () => t("Залипаю в телефон"),
  coffee: () => t("Пью кофе вечером"),
};
const PREPARE = [30, 45, 60, 90, 120];
const LATENCY: [number, () => string][] = [
  [15, () => t("Быстро")],
  [30, () => t("За полчаса")],
  [45, () => t("Дольше")],
];

type Step =
  | "age"
  | "work"
  | "prepare"
  | "wake"
  | "weekday"
  | "free"
  | "uneven"
  | "latency"
  | "feel"
  | "troubles";

/**
 * Тест режима. Последний ответ сразу ставит график: раньше его нужно было ещё подтвердить, и
 * результат терялся вместе с закрытым окном.
 */
export function SleepQuiz({
  schedule,
  saved,
  onSaved,
  onClose,
}: {
  schedule: SleepSchedule;
  /** Ответы прошлого раза: с них начинаем. */
  saved: SleepAnswers | null;
  onSaved: () => void;
  onClose: () => void;
}) {
  const { state } = useToday();
  const { run, pending, error } = useAction();
  const [at, setAt] = useState(0);
  const [plan, setPlan] = useState<BuiltPlan | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [answers, setAnswers] = useState<SleepAnswers>(
    saved ?? {
      age: "adult",
      work: "09:00",
      prepare: 60,
      wake: schedule.weekday.wake,
      weekday: schedule.weekday,
      free: schedule.weekend,
      uneven: null,
      latency: 15,
      feel: "okay",
      troubles: [],
    },
  );
  /** Что человек уже выбрал сам: остальное не подсвечиваем как ответ. */
  const [given, setGiven] = useState<Step[]>(
    saved
      ? ["age", "work", "prepare", "wake", "weekday", "free", "latency", "feel", "troubles"]
      : [],
  );

  const steps: Step[] = [
    "age",
    "work",
    ...(answers.work === null ? [] : (["prepare"] as const)),
    "wake",
    "weekday",
    answers.uneven ? "uneven" : "free",
    "latency",
    "feel",
    "troubles",
  ];
  const step = steps[at];

  const answer = (patch: Partial<SleepAnswers>) => {
    const next = { ...answers, ...patch };
    // Подъём предлагаем такой, чтобы успеть, пока человек не сказал сам.
    const latest = wakeBy(next);
    if (latest && !given.includes("wake") && (step === "work" || step === "prepare")) {
      next.wake = latest;
    }
    setAnswers(next);
    setGiven([...given, step]);
    setProblem(null);
    setAt(at + 1);
  };

  async function finish(troubles: Trouble[]) {
    const next = { ...answers, troubles };
    setAnswers(next);
    try {
      const built = buildPlan(next, formatTime(state.closesAt, state.timeZone));
      if (await run("PUT", "/api/sleep/plan", { answers: next })) {
        setPlan(built);
        onSaved();
      }
    } catch (failure) {
      if (!(failure instanceof RuleError)) throw failure;
      setProblem(failure.message);
    }
  }

  const chips = <K extends string | number>(
    items: (readonly [K, string])[],
    selected: K | undefined,
    onPick: (key: K) => void,
  ) => (
    <div className="grid grid-cols-3 gap-2">
      {items.map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={selected === key}
          onClick={() => onPick(key)}
          className={`btn px-2 py-4 ${selected === key ? "btn-primary" : ""}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
  const known = <K,>(key: Step, value: K) => (given.includes(key) ? value : undefined);

  const latest = wakeBy(answers);
  const questions: Record<Step, [title: string, hint: string | null, body: ReactNode]> = {
    age: [
      t("Сколько тебе лет?"),
      t("От возраста зависит, сколько сна нужно"),
      chips(
        (Object.keys(AGES) as Age[]).map((key) => [key, AGES[key].label] as const),
        known("age", answers.age),
        (age) => answer({ age }),
      ),
    ],
    work: [
      t("Во сколько нужно быть на работе или учёбе?"),
      null,
      <div key="work" className="flex flex-col gap-3">
        <TimeForm
          fields={[["work", t("Начало")]]}
          values={{ work: answers.work ?? "09:00" }}
          onDone={({ work }) => answer({ work })}
        />
        <button type="button" onClick={() => answer({ work: null })} className="btn py-3">
          {t("Твёрдого времени нет")}
        </button>
      </div>,
    ],
    prepare: [
      t("Сколько нужно на сборы и дорогу?"),
      t("От подъёма до начала"),
      chips(
        PREPARE.map((minutes) => [minutes, formatDuration(minutes)] as const),
        known("prepare", answers.prepare),
        (prepare) => answer({ prepare }),
      ),
    ],
    wake: [
      t("Во сколько хочешь вставать?"),
      latest && t("Чтобы успеть, не позже {0}", latest),
      <TimeForm
        key="wake"
        fields={[["wake", t("Подъём")]]}
        values={{ wake: answers.wake }}
        onDone={({ wake }) => answer({ wake })}
      />,
    ],
    weekday: [
      t("Как спишь в будни сейчас?"),
      t("Как есть, а не как хочется"),
      <div key="weekday" className="flex flex-col gap-3">
        <TimeForm
          fields={[
            ["bed", t("Ложусь")],
            ["wake", t("Подъём")],
          ]}
          values={{ ...answers.weekday }}
          onDone={(weekday) => answer({ weekday: weekday as unknown as SleepTimes, uneven: null })}
        />
        <button
          type="button"
          onClick={() => answer({ uneven: answers.uneven ?? { from: "00:00", to: "03:00" } })}
          className="btn py-3"
        >
          {t("Каждый день по-разному")}
        </button>
      </div>,
    ],
    uneven: [
      t("Между какими часами засыпаешь?"),
      t("Примерно, за последние пару недель"),
      <TimeForm
        key="uneven"
        fields={[
          ["from", t("Самое раннее")],
          ["to", t("Самое позднее")],
        ]}
        values={{ ...answers.uneven }}
        onDone={({ from, to }) => answer({ uneven: { from, to } })}
      />,
    ],
    free: [
      t("А в выходной без будильника?"),
      t("Так видно, к какому времени тянет тело"),
      <TimeForm
        key="free"
        fields={[
          ["bed", t("Ложусь")],
          ["wake", t("Подъём")],
        ]}
        values={{ ...answers.free }}
        onDone={(free) => answer({ free: free as unknown as SleepTimes })}
      />,
    ],
    latency: [
      t("Быстро засыпаешь?"),
      null,
      chips(
        LATENCY.map(([minutes, label]) => [minutes, label()] as const),
        known("latency", answers.latency),
        (latency) => answer({ latency }),
      ),
    ],
    feel: [
      t("Как чувствуешь себя днём?"),
      null,
      chips(
        (Object.keys(MORNINGS) as Morning[]).map((key) => [key, MORNINGS[key].label] as const),
        known("feel", answers.feel),
        (feel) => answer({ feel }),
      ),
    ],
    troubles: [
      t("Что мешает спать?"),
      t("Можно несколько. По ответам подберём советы"),
      <Troubles
        key="troubles"
        value={answers.troubles}
        pending={pending}
        onDone={(troubles) => void finish(troubles)}
      />,
    ],
  };

  if (plan) {
    return (
      <Modal title={t("График готов")} onClose={onClose}>
        <Result plan={plan} answers={answers} />
        <button type="button" onClick={onClose} className="btn btn-primary mt-6 w-full py-3">
          {t("Понятно")}
        </button>
      </Modal>
    );
  }

  const [title, hint, body] = questions[step];
  const failure = problem ?? error;
  return (
    <Modal title={title} onClose={onClose}>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-5">{body}</div>
      {failure && (
        <p role="alert" className="mt-4 text-sm text-danger">
          {failure}
        </p>
      )}
      <div className="mt-5 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => (at > 0 ? setAt(at - 1) : onClose())}
          className="-ml-3 rounded-lg px-3 py-2 text-sm font-bold text-muted transition-colors hover:text-foreground"
        >
          {at > 0 ? t("Назад") : t("Закрыть")}
        </button>
        <p className="text-sm text-muted tabular-nums">
          {at + 1}/{steps.length}
        </p>
      </div>
    </Modal>
  );
}

function TimeForm({
  fields,
  values,
  onDone,
}: {
  fields: [name: string, label: string][];
  values: Record<string, string>;
  onDone: (values: Record<string, string>) => void;
}) {
  return (
    <form
      onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onDone(Object.fromEntries(fields.map(([name]) => [name, String(data.get(name))])));
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex gap-3">
        {fields.map(([name, label]) => (
          <label key={name} className="flex flex-1 flex-col gap-2 text-sm text-muted">
            {label}
            <input
              type="time"
              name={name}
              defaultValue={values[name]}
              required
              className="field text-center text-xl text-foreground tabular-nums"
            />
          </label>
        ))}
      </div>
      <button type="submit" className="btn btn-primary py-3">
        {t("Дальше")}
      </button>
    </form>
  );
}

function Troubles({
  value,
  pending,
  onDone,
}: {
  value: Trouble[];
  pending: boolean;
  onDone: (value: Trouble[]) => void;
}) {
  const [picked, setPicked] = useState(value);
  return (
    <div className="flex flex-col gap-2">
      {TROUBLES.map((key) => {
        const on = picked.includes(key);
        return (
          <button
            key={key}
            type="button"
            aria-pressed={on}
            onClick={() => setPicked(on ? picked.filter((item) => item !== key) : [...picked, key])}
            className={`btn py-3 text-left ${on ? "bg-primary/25 ring-1 ring-primary" : ""}`}
          >
            {TROUBLE_NAMES[key]()}
          </button>
        );
      })}
      <button
        type="button"
        disabled={pending}
        onClick={() => onDone(picked)}
        className="btn btn-primary mt-2 py-3"
      >
        {pending ? t("Считаем…") : picked.length ? t("Готово") : t("Ничего не мешает")}
      </button>
    </div>
  );
}

/** Итог: куда идём, с чего начинаем и почему так. */
function Result({ plan, answers }: { plan: BuiltPlan; answers: SleepAnswers }) {
  const { feel, age, latency } = answers;
  const { schedule, final, nights, midSleep, chronotype, jetlag } = plan;
  const [min, max] = AGES[age].range;
  const need = [formatDuration(schedule.goalMinutes), formatDuration(latency)] as const;
  const norm = [formatDuration(min), formatDuration(max)] as const;
  const why =
    chronotype === null
      ? [
          t(
            "Вставай каждый день в {0}, и в выходные тоже. Отбой подтянется за подъёмом.",
            final.wake,
          ),
          t(
            "Сна нужно {0}, и ещё {1}, чтобы уснуть. Норма возраста — от {2} до {3}: сон у тебя скачет, поэтому считали по ней.",
            ...need,
            ...norm,
          ),
        ]
      : [
          t(
            "Сна нужно {0}, и ещё {1}, чтобы уснуть. Это твоё среднее за неделю{2}. Норма возраста — от {3} до {4}.",
            ...need,
            MORNINGS[feel].extra > 0 ? t(" и запас, раз днём нет сил") : "",
            ...norm,
          ),
          chronotype === "late"
            ? t("Ты скорее сова: без будильника середина твоего сна около {0}.", midSleep)
            : chronotype === "early"
              ? t("Ты скорее жаворонок: без будильника середина твоего сна около {0}.", midSleep)
              : t(
                  "Ты не сова и не жаворонок: без будильника середина твоего сна около {0}.",
                  midSleep,
                ),
          ...(jetlag >= 60
            ? [
                t(
                  "В выходные сон уезжает на {0}. Каждый понедельник это как смена часового пояса.",
                  formatDuration(jetlag),
                ),
              ]
            : []),
        ];
  return (
    <div className="mt-4 flex flex-col gap-5">
      <div>
        <p className="text-4xl leading-none font-extrabold tracking-tight tabular-nums">
          {final.bed} – {final.wake}
        </p>
        <p className="mt-3">
          {nights > 0
            ? t(
                "Начинаем с {0}. За каждую ночь вовремя график сам сдвинется на 15 минут, до цели таких ночей: {1}.",
                schedule.weekday.bed,
                nights,
              )
            : t("Начинаем сразу: шаги не нужны.")}
        </p>
      </div>
      <ul className="flex flex-col gap-2.5 text-sm text-muted">
        {why.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      <p className="text-xs text-muted">
        {t("Это расчёт по нормам и твоим ответам, а не медицинский совет.")}
      </p>
    </div>
  );
}
