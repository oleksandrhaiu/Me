"use client";

import { Reorder, useDragControls } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { SettingGroup } from "@/components/settings/group";
import { usePrefs } from "@/components/settings/prefs-settings";
import { Switch } from "@/components/switch";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { hasGames, MAX_MOBILE_TABS, type MobileTab } from "@/lib/rules/prefs";
import { inOrder } from "@/lib/rules/sidebar";
import { TABS } from "./app-nav";
import { saveNavOrder } from "./nav-order";

/**
 * Нижнее меню телефона: от одного до трёх разделов и их порядок, остальное — в «Обзоре». Меню под листом
 * меняется сразу. Порядок общий с главным меню на компьютере.
 */
export function NavSetup() {
  const { state } = useToday();
  const { prefs, change } = usePrefs();
  // Пока тащат, порядок живёт здесь. На сервер он уходит, когда раздел отпустили.
  const [dragged, setDragged] = useState<MobileTab[] | null>(null);
  const tabs = inOrder(
    TABS.filter(({ key }) => key !== "games" || hasGames(prefs.pointsMode)),
    ({ key }) => key,
    dragged ?? state.sidebar.nav,
  );
  const keys = tabs.map(({ key }) => key);
  // Выбранные игры могут быть выключены вместе с очками: в счёт идёт только видимое.
  const chosen = keys.filter((key) => prefs.mobileTabs.includes(key));

  function commit(order: MobileTab[]) {
    setDragged(null);
    saveNavOrder(order);
  }
  function step(key: MobileTab, by: number) {
    const index = keys.indexOf(key);
    if (index + by < 0 || index + by >= keys.length) return;
    commit(keys.toSpliced(index, 1).toSpliced(index + by, 0, key));
  }

  return (
    <SettingGroup
      title={t("Нижнее меню")}
      note={t("До трёх разделов внизу экрана, остальное — в «Обзоре»")}
    >
      <Reorder.Group
        axis="y"
        aria-label={t("Разделы в нижнем меню")}
        values={keys}
        onReorder={setDragged}
      >
        {tabs.map((tab) => {
          const on = chosen.includes(tab.key);
          return (
            <Row
              key={tab.key}
              tab={tab}
              on={on}
              disabled={on ? chosen.length === 1 : chosen.length >= MAX_MOBILE_TABS}
              onChange={() =>
                void change({
                  mobileTabs: on
                    ? chosen.filter((key) => key !== tab.key)
                    : keys.filter((key) => key === tab.key || chosen.includes(key)),
                })
              }
              onStep={(by) => step(tab.key, by)}
              onDrop={() => dragged && commit(dragged)}
            />
          );
        })}
      </Reorder.Group>
    </SettingGroup>
  );
}

function Row({
  tab,
  on,
  disabled,
  onChange,
  onStep,
  onDrop,
}: {
  tab: (typeof TABS)[number];
  on: boolean;
  disabled: boolean;
  onChange: () => void;
  onStep: (by: number) => void;
  onDrop: () => void;
}) {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={tab.key}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ backgroundColor: "var(--color-raised)" }}
      className="row-line flex items-center rounded-control"
    >
      <button
        type="button"
        data-grip
        aria-label={t("Переставить: {0}. Стрелки вверх и вниз", tab.label)}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          onStep(by);
        }}
        className="grid h-14 w-11 shrink-0 cursor-grab touch-none place-items-center text-muted/60"
      >
        <Icon path={ICONS.grip} className="size-4.5 [stroke-width:2.2]" />
      </button>
      <div className="min-w-0 flex-1">
        <Switch
          label={
            <span className="flex items-center gap-3">
              {tab.icon ? (
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className={`size-5.5 transition-colors ${on ? "text-primary" : "text-muted"}`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d={tab.icon} />
                </svg>
              ) : (
                <Icon
                  path={ICONS.user}
                  className={`size-5.5 ${on ? "text-primary" : "text-muted"}`}
                />
              )}
              {tab.label}
            </span>
          }
          checked={on}
          disabled={disabled}
          onChange={onChange}
        />
      </div>
    </Reorder.Item>
  );
}
