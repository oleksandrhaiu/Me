"use client";

import { useState, type ReactNode } from "react";
import { FocusScreen } from "@/components/focus/focus-screen";
import { GamesScreen } from "@/components/games/games-screen";
import { OfflineBanner } from "@/components/offline/offline-banner";
import { Segments } from "@/components/segments";
import { NotifyPrompt } from "@/components/shell/notify-prompt";
import { Screen } from "@/components/shell/screen";
import { TimerStrip } from "@/components/shell/timer-strip";
import { UpdateBanner } from "@/components/shell/update-banner";
import { SleepNow } from "@/components/sleep/sleep-now";
import { SessionOver } from "@/components/today/alerts";
import { DayWidget } from "@/components/today/day-widget";
import { HabitList } from "@/components/today/habit-list";
import { StillToday, useToday, type Toast } from "@/components/today/today-provider";
import { TaskRow } from "@/components/today/task-row";
import { playSound } from "@/components/today/sounds";
import { inDesktopApp, notifyDesktop } from "@/lib/desktop";
import { t } from "@/lib/i18n";
import type { GateStatus } from "@/lib/rules/gate";
import {
  FOCUS,
  focusDay,
  focusName,
  gateDay,
  gateName,
  gateStatuses,
  habitSamples,
  noticeSamples,
  sampleDay,
  sleepDays,
  taskSamples,
  type FocusSample,
  type NoticeSample,
} from "./samples";

type Tab = "tasks" | "notices" | "popups" | "habits" | "games" | "focus";
const TABS: { key: Tab; label: string }[] = [
  {
    key: "tasks",
    get label() {
      return t("Задачи");
    },
  },
  {
    key: "notices",
    get label() {
      return t("Уведомления");
    },
  },
  {
    key: "popups",
    get label() {
      return t("Плашки");
    },
  },
  {
    key: "habits",
    get label() {
      return t("Привычки");
    },
  },
  {
    key: "games",
    get label() {
      return t("Игры");
    },
  },
  {
    key: "focus",
    get label() {
      return t("Фокус");
    },
  },
];

/**
 * Всё, что трудно застать самому: каждый вид задачи, уведомления, плашки. Компоненты настоящие, данные —
 * примеры (samples.ts), на сервер ничего не уходит. Адрес — /states.
 */
export function StatesScreen() {
  const [tab, setTab] = useState<Tab>("tasks");
  return (
    <Screen title={t("Все состояния")}>
      <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
        <Segments
          label={t("Раздел")}
          options={TABS}
          value={tab}
          onChange={setTab}
          className="w-max"
        />
      </div>
      {tab === "tasks" && <Tasks />}
      {tab === "notices" && <Notices />}
      {tab === "popups" && <Popups />}
      {tab === "habits" && <Habits />}
      {tab === "games" && <Games />}
      {tab === "focus" && <Focus />}
    </Screen>
  );
}

/** Слева — что это, справа — как выглядит. На телефоне одно под другим. */
function Sample({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-x-6 gap-y-1.5 md:grid-cols-[13rem_minmax(0,1fr)]">
      <p className="text-sm text-muted">{name}</p>
      {children}
    </div>
  );
}

function Tasks() {
  const { state } = useToday();
  const [toggled, setToggled] = useState<string[]>([]);
  const toggle = (id: string) =>
    setToggled((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  const nothing = () => {};
  return (
    <StillToday state={sampleDay(state)}>
      {taskSamples(state).map(({ title, items }) => (
        <section key={title} className="flex flex-col gap-3">
          <h2 className="section-title">{title}</h2>
          {items.map(({ name, task, when, place, subtasks, nested, selected, tell }) => (
            <Sample key={task.id} name={name}>
              <ul className="group-card">
                <TaskRow
                  task={toggled.includes(task.id) ? { ...task, done: !task.done } : task}
                  nested={nested ?? false}
                  when={when ?? null}
                  place={place ?? null}
                  subtasks={subtasks ?? null}
                  selected={selected ?? false}
                  order=""
                  tell={tell ?? null}
                  onToggle={({ id }) => toggle(id)}
                  onSelect={nothing}
                  onMenu={nothing}
                  onFocus={task.done ? null : nothing}
                  onGrab={nothing}
                  later="tomorrow"
                  onLater={nothing}
                  onRemove={nothing}
                />
              </ul>
            </Sample>
          ))}
        </section>
      ))}
    </StillToday>
  );
}

/** Настоящее уведомление на этом устройстве, если их разрешили: тем же способом, что и присланное. */
async function notifyHere({ kind, title, body }: NoticeSample["notice"]) {
  if (inDesktopApp()) return notifyDesktop(title, body);
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const worker = await navigator.serviceWorker?.getRegistration();
  await worker?.showNotification(title, {
    body,
    tag: `sample-${kind}`,
    icon: "/icons/icon-192.png",
  });
}

function Notices() {
  const { state, showToast } = useToday();
  // Набор считаем один раз: день на экране обновляется, а примеры должны стоять.
  const [samples] = useState(() => noticeSamples(state));
  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        {t(
          "«Показать» присылает уведомление на это устройство, если они разрешены, и плашку в приложении.",
        )}
      </p>
      {samples.map(({ when, notice }) => (
        <Sample key={`${when}-${notice.kind}`} name={when}>
          <div className="flex items-center gap-3 rounded-card bg-raised p-3">
            <span
              aria-hidden
              className="size-10 shrink-0 rounded-control bg-[url(/icons/icon-192.png)] bg-cover"
            />
            <p className="min-w-0 flex-1 text-sm">
              <span className="block font-bold">{notice.title}</span>
              <span className="block whitespace-pre-line text-muted">{notice.body}</span>
            </p>
            <button
              type="button"
              onClick={() => {
                const { title, body } = notice;
                showToast({ id: `sample-${notice.kind}`, title, body, notice: true }, "soft");
                void notifyHere(notice).catch(() => undefined);
              }}
              className="btn btn-sm shrink-0"
            >
              {t("Показать")}
            </button>
          </div>
        </Sample>
      ))}
    </section>
  );
}

type Popup = "goal" | "offline" | "update" | "ask" | "askShort" | "over" | "strip";

function Popups() {
  const { state, showToast, hideToast, now } = useToday();
  const [shown, setShown] = useState<Popup | null>(null);
  const [points, setPoints] = useState(20);
  const [started] = useState(now);
  const close = () => setShown(null);
  const day = sampleDay(state);

  const toast = (changes: Partial<Toast> & Pick<Toast, "title">) => () =>
    showToast({ id: "sample", ...changes });
  const hide = () => hideToast("sample");
  const toasts: [string, () => void][] = [
    [t("Готово"), toast({ title: t("Копия готова") })],
    [t("С кнопкой «Отменить»"), toast({ title: t("В корзине"), undo: hide })],
    [t("С кнопкой «Открыть»"), toast({ title: t("Задача добавлена"), open: hide })],
    [t("Ошибка"), toast({ title: t("Нужна сеть, попробуй ещё раз"), tone: "error" })],
  ];
  const banners: [Popup, string][] = [
    ["goal", t("Прибавились очки")],
    ["offline", t("Нет сети")],
    ["update", t("Новая версия для Mac и Windows")],
    ["ask", t("Предложение включить уведомления")],
    ["askShort", t("То же на втором устройстве")],
    ["over", t("Время игры вышло")],
  ];
  const press = (key: Popup) => {
    if (key === "goal") setPoints((value) => (value >= 60 ? 10 : value + 10));
    if (key === "over") playSound("soft");
    setShown(shown === key && key !== "goal" ? null : key);
  };
  const button = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="btn btn-sm justify-self-start">
      {label}
    </button>
  );

  return (
    <>
      <section className="flex flex-col gap-3">
        <h2 className="section-title">{t("Короткие сообщения")}</h2>
        {toasts.map(([name, show]) => (
          <Sample key={name} name={name}>
            {button(t("Показать"), show)}
          </Sample>
        ))}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="section-title">{t("Плашки и окна")}</h2>
        {banners.map(([key, name]) => (
          <Sample key={key} name={name}>
            {button(shown === key && key !== "goal" ? t("Скрыть") : t("Показать"), () =>
              press(key),
            )}
          </Sample>
        ))}
        <div className="md:hidden">
          <Sample name={t("Идёт фокус, а открыт другой раздел")}>
            {button(shown === "strip" ? t("Скрыть") : t("Показать"), () => press("strip"))}
          </Sample>
        </div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="section-title">{t("Сон")}</h2>
        {sleepDays(state, started).map(({ name, day }) => (
          <Sample key={name} name={name}>
            <div className="max-w-80">
              <StillToday state={day}>
                <SleepNow />
              </StillToday>
            </div>
          </Sample>
        ))}
      </section>
      <StillToday state={{ ...day, points: { ...day.points, total: points, tasks: points } }}>
        <DayWidget />
      </StillToday>
      {shown === "offline" && <OfflineBanner preview />}
      {shown === "update" && <UpdateBanner preview="9.9.9" />}
      {shown === "ask" && <NotifyPrompt preview={{ offer: "full", onClose: close }} />}
      {shown === "askShort" && <NotifyPrompt preview={{ offer: "short", onClose: close }} />}
      {shown === "over" && <SessionOver onClose={close} />}
      {shown === "strip" && (
        <StillToday state={focusDay(state, "running", started)}>
          <TimerStrip />
        </StillToday>
      )}
    </>
  );
}

function Habits() {
  const { state } = useToday();
  const [day] = useState(() => ({
    ...sampleDay(state),
    habits: habitSamples(state).map(({ habit }) => habit),
  }));
  // Приглашения друзей в списке настоящие, поэтому нажимать здесь нельзя.
  return (
    <div inert>
      <StillToday state={day}>
        <HabitList />
      </StillToday>
    </div>
  );
}

/** Целый экран в рамке. Нажимать в нём нечего: он показывает, а не работает. */
const Frame = ({ children }: { children: ReactNode }) => (
  <div inert className="overflow-hidden rounded-card ring-1 ring-foreground/8">
    {children}
  </div>
);

function Pills<T extends string>({
  options,
  name,
  value,
  onChange,
}: {
  options: readonly T[];
  name: (key: T) => string;
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((key) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="btn btn-sm aria-pressed:bg-primary/25"
        >
          {name(key)}
        </button>
      ))}
    </div>
  );
}

function Games() {
  const { state, now } = useToday();
  const [started] = useState(now);
  const [status, setStatus] = useState<GateStatus>("LOCKED_TASKS");
  return (
    <>
      <Pills options={gateStatuses} name={gateName} value={status} onChange={setStatus} />
      <Frame>
        <StillToday key={status} state={gateDay(state, status, started)}>
          <GamesScreen />
        </StillToday>
      </Frame>
    </>
  );
}

function Focus() {
  const { state, now } = useToday();
  const [started] = useState(now);
  const [key, setKey] = useState<FocusSample>("running");
  return (
    <>
      <Pills options={FOCUS} name={focusName} value={key} onChange={setKey} />
      <Frame>
        <StillToday key={key} state={focusDay(state, key, started)}>
          <FocusScreen />
        </StillToday>
      </Frame>
    </>
  );
}
