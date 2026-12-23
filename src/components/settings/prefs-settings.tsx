"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Switch } from "@/components/switch";
import { Segments } from "@/components/segments";
import { SettingGroup, SettingRow } from "./group";
import {
  BACKDROP_KEY,
  BACKDROPS,
  DEFAULT_BACKDROP,
  setBackdrop,
  type Backdrop,
} from "@/components/orbs";
import { useToday } from "@/components/today/today-provider";
import { soundsOn, setSoundsOn, SOUNDS_CHANGED } from "@/components/today/sounds";
import { useSidebar } from "@/components/today/use-sidebar";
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
  hasGames,
  hasPoints,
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
    key: "score",
    icon: "focus",
    title: () => t("Очки без игр"),
    text: () => t("Очки, цель дня и стрик как обычно. Раздела игр нет"),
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
    title: () => t("Без очков и игр"),
    text: () => t("Только задачи, фокус, привычки и сон"),
  },
];

/** Как устроены очки: четыре режима карточками. */
export function ModePicker() {
  const { prefs, change } = usePrefs();
  return (
    <div role="radiogroup" aria-label={t("Режим")} className="grid gap-2 sm:grid-cols-2">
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
              on ? "bg-primary/15 ring-1 ring-primary/60" : "bg-tile hover:bg-foreground/8"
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

/** Из настроек задач — к примерам, как их писать. */
export function QuickInputLink() {
  return (
    <div className="group-card">
      <Link
        href="/settings/guide"
        prefetch
        className="flex min-h-14 items-center gap-3 rounded-control px-3 py-2 transition-colors hover:bg-foreground/5"
      >
        <Icon path={ICONS.edit} className="size-5 text-primary" />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{t("Быстрый ввод")}</span>
          <span className="mt-0.5 block text-sm text-muted">
            {t("Напиши «завтра в 18:30» — срок встанет сам")}
          </span>
        </span>
        <Icon path={ICONS.next} className="size-4 text-muted" />
      </Link>
    </div>
  );
}

/** Дела и привычки: вопрос об очках при создании и привычки в «Сегодня». */
export function TaskPrefs() {
  const { prefs, change } = usePrefs();
  const { state } = useToday();
  const { setExtra } = useSidebar();
  return (
    <SettingGroup>
      {hasPoints(prefs.pointsMode) && (
        <Switch
          label={t("Спрашивать очки при создании")}
          note={t("На компьютере после Enter всплывает выбор: стрелки меняют, Enter сохраняет")}
          checked={prefs.askPoints}
          onChange={(askPoints) => void change({ askPoints })}
        />
      )}
      <Switch
        label={t("Разбор просроченного")}
        note={t("Когда накопилось две и больше, над «Сегодня» можно разобрать их по одной")}
        checked={state.sidebar.show["extra:review"] !== "never"}
        onChange={(on) => setExtra("extra:review", on)}
      />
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
    </SettingGroup>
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
  const tabs = MOBILE_TABS.filter((tab) => tab !== "games" || hasGames(prefs.pointsMode));
  const chosen = prefs.mobileTabs;

  function toggle(tab: MobileTab) {
    const next = chosen.includes(tab)
      ? chosen.filter((item) => item !== tab)
      : [...chosen, tab].toSorted((a, b) => MOBILE_TABS.indexOf(a) - MOBILE_TABS.indexOf(b));
    if (next.length === 0 || next.length > MAX_MOBILE_TABS) return;
    void change({ mobileTabs: next });
  }

  return (
    <SettingGroup
      title={t("Нижнее меню")}
      note={t("До трёх разделов внизу экрана, остальное — в «Обзоре»")}
    >
      <div
        role="group"
        aria-label={t("Разделы в нижнем меню")}
        className="flex flex-wrap gap-2 p-3"
      >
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
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-40 pointer-coarse:py-3 ${
                on
                  ? "bg-primary text-background"
                  : "bg-foreground/6 text-muted hover:bg-foreground/10"
              }`}
            >
              {TAB_NAMES[tab]()}
            </button>
          );
        })}
      </div>
    </SettingGroup>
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
    <SettingGroup>
      <Switch
        label={t("Звуки")}
        note={t("Конец фокуса и игры, напоминания. Только на этом устройстве")}
        checked={on}
        onChange={setSoundsOn}
      />
    </SettingGroup>
  );
}

const BACKDROP_NAMES: Record<Backdrop, () => string> = {
  live: () => t("Яркие"),
  calm: () => t("Тихие"),
  off: () => t("Нет"),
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
    <SettingRow title={t("Сферы на фоне")} note={t("Только на этом устройстве")}>
      <Segments
        label={t("Сферы на фоне")}
        options={BACKDROPS.map((key) => ({ key, label: BACKDROP_NAMES[key]() }))}
        value={value}
        onChange={setBackdrop}
      />
    </SettingRow>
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
  off: () => t("Цели дня в задачах не видно. Очки считаются как обычно"),
};

/** Как в «Делах» видна цель дня: строка плана, плашка с играми или никак. */
export function GoalPicker() {
  const { prefs, change } = usePrefs();
  const { state } = useToday();
  const { setExtra } = useSidebar();
  if (!hasPoints(prefs.pointsMode)) return null;
  const games = hasGames(prefs.pointsMode);
  // Считать до игр без игр нечего: остаётся план.
  const goalView = !games && prefs.goalView === "games" ? "plan" : prefs.goalView;
  return (
    <SettingGroup>
      <SettingRow title={t("Цель дня в задачах")} note={GOAL_NOTES[goalView]()}>
        <Segments
          label={t("Цель дня в задачах")}
          options={GOAL_VIEWS.filter((key) => games || key !== "games").map((key) => ({
            key,
            label: GOAL_NAMES[key](),
          }))}
          value={goalView}
          onChange={(goalView) => void change({ goalView })}
        />
      </SettingRow>
      {goalView === "plan" && (
        <SettingRow
          title={t("План на день")}
          note={
            games
              ? t("Только для тебя: хороший день и игры — от {0} очков", DAY_GOAL_POINTS)
              : t("Только для тебя: хороший день — от {0} очков", DAY_GOAL_POINTS)
          }
        >
          <Segments
            label={t("План на день")}
            options={DAY_PLANS.map((plan) => ({ key: `${plan}`, label: `${plan}` }))}
            value={`${prefs.dayPlan}`}
            onChange={(key) => void change({ dayPlan: Number(key) })}
          />
        </SettingRow>
      )}
      {goalView !== "off" && (
        <Switch
          label={t("Очки летят в цель дня")}
          note={t("Сделал задачу — её кружок улетает в плашку")}
          checked={state.sidebar.show["extra:fly"] !== "never"}
          onChange={(on) => setExtra("extra:fly", on)}
        />
      )}
    </SettingGroup>
  );
}
