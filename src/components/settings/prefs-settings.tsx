"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Switch } from "@/components/switch";
import { Segments } from "@/components/segments";
import { ModeCards } from "./mode-cards";
import { SettingGroup, SettingRow } from "./group";
import {
  BACKDROP_KEY,
  BACKDROPS,
  DEFAULT_BACKDROP,
  setBackdrop,
  type Backdrop,
} from "@/components/orbs";
import { Unfold } from "@/components/unfold";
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

/** Как устроены очки: четыре режима карточками. */
export function ModePicker() {
  const { prefs, change } = usePrefs();
  return (
    <ModeCards
      value={prefs.pointsMode}
      onChange={(pointsMode) => void change({ pointsMode }, { menu: true })}
      className="sm:grid-cols-2"
    />
  );
}

/** Что видно в «Сегодня». */
export function TaskPrefs() {
  const { prefs, change } = usePrefs();
  const { state } = useToday();
  const { setExtra } = useSidebar();
  return (
    <SettingGroup>
      <Switch
        label={t("Предлагать разобрать просроченное")}
        checked={state.sidebar.show["extra:review"] !== "never"}
        onChange={(on) => setExtra("extra:review", on)}
      />
      <Switch
        label={t("Привычки в «Сегодня»")}
        checked={prefs.habitsInToday}
        onChange={(habitsInToday) => void change({ habitsInToday })}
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
    <SettingRow title={t("Сферы на фоне")}>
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
  plan: () => t("Моя цель"),
  games: () => t("До игр"),
  off: () => t("Нет"),
};

/** Что показывает плашка цели дня и спрашивать ли очки у новой задачи. */
export function GoalPicker() {
  const { prefs, change } = usePrefs();
  if (!hasPoints(prefs.pointsMode)) return null;
  const games = hasGames(prefs.pointsMode);
  // Считать до игр без игр нечего: остаётся план.
  const goalView = !games && prefs.goalView === "games" ? "plan" : prefs.goalView;
  return (
    <SettingGroup>
      <SettingRow title={t("Показывать цель дня")} note={t("Всплывает после сделанной задачи")}>
        <Segments
          label={t("Показывать цель дня")}
          options={GOAL_VIEWS.filter((key) => games || key !== "games").map((key) => ({
            key,
            label: GOAL_NAMES[key](),
          }))}
          value={goalView}
          onChange={(goalView) => void change({ goalView })}
        />
      </SettingRow>
      <Unfold show={goalView === "plan"} className="row-line">
        <SettingRow
          title={t("Моя цель")}
          note={
            games
              ? t("Игры открываются с {0} очков", DAY_GOAL_POINTS)
              : t("Хороший день — от {0} очков", DAY_GOAL_POINTS)
          }
        >
          <Segments
            label={t("Моя цель")}
            options={DAY_PLANS.map((plan) => ({ key: `${plan}`, label: `${plan}` }))}
            value={`${prefs.dayPlan}`}
            onChange={(key) => void change({ dayPlan: Number(key) })}
          />
        </SettingRow>
      </Unfold>
      <Switch
        label={t("Спрашивать очки у новой задачи")}
        note={t("Только на компьютере")}
        checked={prefs.askPoints}
        onChange={(askPoints) => void change({ askPoints })}
      />
    </SettingGroup>
  );
}
