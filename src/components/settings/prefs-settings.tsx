"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Switch } from "@/components/switch";
import { Segments } from "@/components/segments";
import { BACKDROP_KEY, BACKDROPS, DEFAULT_BACKDROP, type Backdrop } from "@/components/orbs";
import { useToday } from "@/components/today/today-provider";
import { soundsOn, setSoundsOn, SOUNDS_CHANGED } from "@/components/today/sounds";
import { t } from "@/lib/i18n";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import {
  DAY_PLANS,
  GOAL_VIEWS,
  type GoalView,
  MAX_MOBILE_TABS,
  MOBILE_TABS,
  type MobileTab,
  type PointsMode,
  type Prefs,
} from "@/lib/rules/prefs";

/** Меняет настройку сразу, без кнопки «Сохранить». Меню видит её сразу (live-prefs). */
export function usePrefs() {
  const { state, send, showToast } = useToday();
  const router = useRouter();
  async function change(patch: Partial<Prefs>, { menu = false } = {}) {
    const error = await send("PATCH", "/api/prefs", patch, (current) => ({
      ...current,
      prefs: { ...current.prefs, ...patch },
    }));
    if (error) return showToast({ id: "prefs", title: error, tone: "error" });
    if (menu) router.refresh();
  }
  return { prefs: state.prefs, change };
}

const MODES: {
  key: PointsMode;
  icon: keyof typeof ICONS;
  title: () => string;
  text: () => string;
}[] = [
  {
    key: "points",
    icon: "star",
    title: () => t("Очки и игры"),
    text: () => t("Задачи, фокус и привычки дают очки, очки открывают игры"),
  },
  {
    key: "tracker",
    icon: "gamepad",
    title: () => t("Только учёт игр"),
    text: () => t("Очков нет, игры открыты. Видно, сколько играешь"),
  },
  {
    key: "tasks",
    icon: "check",
    title: () => t("Без игр"),
    text: () => t("Задачи, фокус, привычки и сон. Раздела игр нет"),
  },
];

/** Как устроены очки: три режима карточками. */
export function ModePicker() {
  const { prefs, change } = usePrefs();
  return (
    <div role="radiogroup" aria-label={t("Режим")} className="grid gap-2 sm:grid-cols-3">
      {MODES.map(({ key, icon, title, text }) => {
        const on = prefs.pointsMode === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => !on && void change({ pointsMode: key }, { menu: true })}
            className={`flex flex-col items-start gap-2 rounded-card p-4 text-left transition-colors ${
              on ? "bg-primary/15 ring-1 ring-primary/60" : "bg-white/4 hover:bg-white/7"
            }`}
          >
            <Icon path={ICONS[icon]} className={`size-5 ${on ? "text-primary" : "text-muted"}`} />
            <span className="font-bold">{title()}</span>
            <span className="text-sm text-muted">{text()}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Дела и привычки: вопрос об очках при создании и привычки в «Сегодня». */
export function TaskPrefs() {
  const { prefs, change } = usePrefs();
  return (
    <div className="flex flex-col gap-3">
      {prefs.pointsMode === "points" && (
        <Switch
          label={t("Спрашивать очки при создании")}
          note={t("После Enter всплывает выбор: стрелки меняют, Enter сохраняет")}
          checked={prefs.askPoints}
          onChange={(askPoints) => void change({ askPoints })}
        />
      )}
      <Switch
        label={t("Привычки в «Сегодня»")}
        note={t("Иначе они только в своём разделе")}
        checked={prefs.habitsInToday}
        onChange={(habitsInToday) => void change({ habitsInToday })}
      />
      <Switch
        label={t("Дата в «Сегодня»")}
        note={t("Под заголовком")}
        checked={prefs.dateInToday}
        onChange={(dateInToday) => void change({ dateInToday })}
      />
      <Switch
        label={t("Режим дня в «Сегодня»")}
        note={t("«Болею» или «Нет сил на задачи» рядом с датой, пока режим включён")}
        checked={prefs.modeInToday}
        onChange={(modeInToday) => void change({ modeInToday })}
      />
    </div>
  );
}

const TAB_NAMES: Record<MobileTab, () => string> = {
  tasks: () => t("Задачи"),
  focus: () => t("Фокус"),
  games: () => t("Игры"),
  sleep: () => t("Сон"),
  habits: () => t("Привычки"),
  me: () => t("Я"),
};

/** Нижнее меню телефона: до трёх разделов, остальное — в «Обзоре». */
export function MobileTabsPicker() {
  const { prefs, change } = usePrefs();
  const tabs = MOBILE_TABS.filter((tab) => tab !== "games" || prefs.pointsMode !== "tasks");
  const chosen = prefs.mobileTabs;

  function toggle(tab: MobileTab) {
    const next = chosen.includes(tab)
      ? chosen.filter((item) => item !== tab)
      : [...chosen, tab].toSorted((a, b) => MOBILE_TABS.indexOf(a) - MOBILE_TABS.indexOf(b));
    if (next.length === 0 || next.length > MAX_MOBILE_TABS) return;
    void change({ mobileTabs: next });
  }

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label={t("Разделы в нижнем меню")} className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const on = chosen.includes(tab);
          const full = !on && chosen.length >= MAX_MOBILE_TABS;
          return (
            <button
              key={tab}
              type="button"
              aria-pressed={on}
              disabled={full || (on && chosen.length === 1)}
              onClick={() => toggle(tab)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-40 ${
                on ? "bg-primary text-white" : "bg-white/6 text-muted hover:bg-white/10"
              }`}
            >
              {TAB_NAMES[tab]()}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted">
        {t("До трёх разделов внизу экрана, остальное — в «Обзоре»")}
      </p>
    </div>
  );
}

const subscribe = (onChange: () => void) => {
  window.addEventListener(SOUNDS_CHANGED, onChange);
  return () => window.removeEventListener(SOUNDS_CHANGED, onChange);
};

/** Звуки на этом устройстве: конец фокуса, игры, напоминания. */
export function SoundSwitch() {
  const on = useSyncExternalStore(subscribe, soundsOn, () => true);
  return (
    <Switch
      label={t("Звуки")}
      note={t("Конец фокуса и игры, напоминания. Только на этом устройстве")}
      checked={on}
      onChange={setSoundsOn}
    />
  );
}

const BACKDROP_NAMES: Record<Backdrop, () => string> = {
  live: () => t("Живой"),
  calm: () => t("Спокойный"),
  off: () => t("Без фона"),
};

const readBackdrop = () =>
  (document.documentElement.dataset.backdrop as Backdrop | undefined) ?? DEFAULT_BACKDROP;
const onBackdrop = (onChange: () => void) => {
  window.addEventListener(BACKDROP_KEY, onChange);
  return () => window.removeEventListener(BACKDROP_KEY, onChange);
};

/** Фон за экранами на этом устройстве: сферы, тише или ничего. */
export function BackdropPicker() {
  const value = useSyncExternalStore(onBackdrop, readBackdrop, () => DEFAULT_BACKDROP);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span>
        <span className="block font-semibold">{t("Фон")}</span>
        <span className="mt-0.5 block text-sm text-muted">{t("Только на этом устройстве")}</span>
      </span>
      <Segments
        label={t("Фон")}
        options={BACKDROPS.map((key) => ({ key, label: BACKDROP_NAMES[key]() }))}
        value={value}
        onChange={(next) => {
          document.documentElement.dataset.backdrop = next;
          localStorage.setItem(BACKDROP_KEY, next);
          window.dispatchEvent(new Event(BACKDROP_KEY));
        }}
      />
    </div>
  );
}

const GOAL_NAMES: Record<GoalView, () => string> = {
  plan: () => t("План"),
  games: () => t("С играми"),
  off: () => t("Выключить"),
};
const GOAL_NOTES: Record<GoalView, () => string> = {
  plan: () =>
    t("После каждой задачи всплывает плашка: сколько очков из плана и что примерно добрать"),
  games: () => t("То же, но считает до игр: сколько осталось и сколько можно играть"),
  off: () => t("Цели дня в задачах не видно. Очки и игры считаются как обычно"),
};

/** Как в «Делах» видна цель дня: строка плана, плашка с играми или никак. */
export function GoalPicker() {
  const { prefs, change } = usePrefs();
  if (prefs.pointsMode !== "points") return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-semibold">{t("Цель дня в задачах")}</span>
        <Segments
          label={t("Цель дня в задачах")}
          options={GOAL_VIEWS.map((key) => ({ key, label: GOAL_NAMES[key]() }))}
          value={prefs.goalView}
          onChange={(goalView) => void change({ goalView })}
        />
      </div>
      <p className="text-sm text-muted">{GOAL_NOTES[prefs.goalView]()}</p>
      {prefs.goalView === "plan" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">{t("План на день")}</span>
            <span className="mt-0.5 block text-sm text-muted">
              {t("Только для тебя: хороший день и игры — от {0} очков", DAY_GOAL_POINTS)}
            </span>
          </span>
          <Segments
            label={t("План на день")}
            options={DAY_PLANS.map((plan) => ({ key: `${plan}`, label: `${plan}` }))}
            value={`${prefs.dayPlan}`}
            onChange={(key) => void change({ dayPlan: Number(key) })}
          />
        </div>
      )}
    </div>
  );
}
