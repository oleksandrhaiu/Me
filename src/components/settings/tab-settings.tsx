"use client";

import { t } from "@/lib/i18n";
import { Reorder, useDragControls } from "motion/react";
import { useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { useToday } from "@/components/today/today-provider";
import {
  BUILT_IN,
  isGroupHidden,
  tabKeys,
  tabNote,
  tabsOf,
  type TabKey,
} from "@/components/today/lists";
import { useSidebar } from "@/components/today/use-sidebar";
import { MAX_TAB_NOTE, SHOWS, inOrder, type Show } from "@/lib/rules/sidebar";
import { ListMark } from "@/components/today/list-mark";
import { Unfold } from "@/components/unfold";

const SHOW_LABELS: Record<Show, string> = {
  get always() {
    return t("Видна");
  },
  get filled() {
    return t("Если не пусто");
  },
  get never() {
    return t("Скрыта");
  },
};

type Tab = (typeof BUILT_IN)[number];

/** Вкладки в задачах. Списки и метки настраивают в их собственном меню, здесь только возвращают скрытые. */
export function TabSettings() {
  const { state } = useToday();
  const { setOrder } = useSidebar();
  const { builtIn } = tabsOf(state);
  // Пока тащат, порядок живёт здесь. На сервер он уходит, когда вкладку отпустили.
  const [dragged, setDragged] = useState<string[] | null>(null);
  const keys = dragged ?? builtIn.map(({ key }) => key);

  const commit = (next: string[]) => {
    const places = [...next];
    setOrder(tabKeys(state).map((key) => (next.includes(key) ? places.shift()! : key)));
    setDragged(null);
  };
  const step = (key: string, by: number) => {
    const index = keys.indexOf(key);
    if (index + by < 0 || index + by >= keys.length) return;
    commit(keys.toSpliced(index, 1).toSpliced(index + by, 0, key));
  };

  return (
    <section id="tabs" aria-label={t("Вкладки")} className="flex scroll-mt-6 flex-col gap-3 pt-2">
      <h3 className="section-title">{t("Вкладки")}</h3>
      <Reorder.Group axis="y" values={keys} onReorder={setDragged} className="group-card">
        {inOrder(builtIn, ({ key }) => key, keys).map((tab) => (
          <TabRow
            key={tab.key}
            tab={tab}
            onStep={(by) => step(tab.key, by)}
            onDrop={() => dragged && commit(dragged)}
          />
        ))}
      </Reorder.Group>
      <HiddenTabs />
    </section>
  );
}

/** Скрытые списки, папки, метки и целые группы: нажал — вернулись в колонку. */
function HiddenTabs() {
  const { state } = useToday();
  const { setShow, setGroupHidden } = useSidebar();
  const { own, tags } = tabsOf(state);
  const hidden = (key: TabKey) => state.sidebar.show[key] === "never";
  const lists = own.flatMap((item) => ("lists" in item ? item.lists : [item.list]));
  const folders = own.flatMap((item) => ("lists" in item ? [item.folder] : []));
  const rows: { key: string; label: string; mark: ReactNode; back: () => void }[] = [
    ...(["group:lists", "group:tags"] as const)
      .filter((group) => isGroupHidden(group, state))
      .map((group) => ({
        key: group,
        label: group === "group:lists" ? t("Все списки") : t("Все метки"),
        mark: <Icon path={group === "group:lists" ? ICONS.list : ICONS.tag} />,
        back: () => setGroupHidden(group, false),
      })),
    ...folders
      .filter(({ id }) => hidden(`folder:${id}`))
      .map(({ id, title, color }) => ({
        key: `folder:${id}`,
        label: title,
        mark: <ListMark kind="folder" color={color} className="size-4" />,
        back: () => setShow(`folder:${id}`, "always"),
      })),
    ...lists
      .filter(({ id }) => hidden(`list:${id}`))
      .map(({ id, title, color }) => ({
        key: `list:${id}`,
        label: title,
        mark: <ListMark kind="list" color={color} className="size-4" />,
        back: () => setShow(`list:${id}`, "always"),
      })),
    ...tags
      .filter((tag) => hidden(`tag:${tag}`))
      .map((tag) => ({
        key: `tag:${tag}`,
        label: tag,
        mark: <Icon path={ICONS.tag} />,
        back: () => setShow(`tag:${tag}`, "always"),
      })),
  ];

  return (
    <Unfold show={rows.length > 0}>
      <details className="group-card">
        <summary className="fold min-h-12 justify-between rounded-control px-3 text-sm font-semibold transition-colors hover:bg-foreground/5">
          {t("Скрытые списки и метки")}
        </summary>
        <ul>
          {rows.map(({ key, label, mark, back }) => (
            <li key={key} className="row-line flex min-h-11 items-center gap-2.5 pr-1 pl-3 text-sm">
              <span aria-hidden className="grid w-5 shrink-0 place-items-center text-muted">
                {mark}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">{label}</span>
              <button
                type="button"
                aria-label={t("Вернуть: {0}", label)}
                onClick={back}
                className="btn btn-sm"
              >
                {t("Вернуть")}
              </button>
            </li>
          ))}
        </ul>
      </details>
    </Unfold>
  );
}

function TabRow({
  tab: { key, label, icon },
  onStep,
  onDrop,
}: {
  tab: Tab;
  onStep: (by: number) => void;
  onDrop: () => void;
}) {
  const { state } = useToday();
  const { setShow, setNote } = useSidebar();
  const controls = useDragControls();
  const show = state.sidebar.show[key] ?? "always";
  const note = tabNote(key, state);
  const usual = BUILT_IN.find((tab) => tab.key === key)?.note ?? "";
  // Пустыми бывают только вкладки, в которых лежат дела.
  const canBeEmpty = key !== "done" && key !== "archive";

  return (
    <Reorder.Item
      value={key}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ backgroundColor: "var(--color-raised)" }}
      className="row-line flex h-11 items-center gap-2 rounded-control pr-1 pl-2"
    >
      <button
        type="button"
        aria-label={t("Переставить: {0}. Стрелки вверх и вниз", label)}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          onStep(by);
        }}
        className="grid h-full w-6 shrink-0 cursor-grab touch-none place-items-center text-muted/60 transition-colors hover:text-foreground"
      >
        <Icon path={ICONS.grip} className="size-4.5 [stroke-width:2.2]" />
      </button>
      <div
        className={`flex h-full min-w-0 flex-1 items-center gap-2 text-sm ${show === "never" ? "opacity-45" : ""}`}
      >
        <span aria-hidden className="grid w-5 shrink-0 place-items-center leading-none text-muted">
          <Icon path={icon} />
        </span>
        <span className="max-w-[60%] shrink-0 truncate font-semibold">{label}</span>
        <input
          key={note}
          aria-label={t("Описание: {0}", label)}
          placeholder={t("Описание")}
          defaultValue={note}
          maxLength={MAX_TAB_NOTE}
          autoComplete="off"
          onBlur={(event) => {
            const text = event.target.value.trim();
            setNote(key, text === usual ? "" : text);
          }}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="h-full min-w-0 flex-1 truncate bg-transparent text-muted outline-none placeholder:text-muted/40 focus:text-foreground"
        />
      </div>
      {key !== "today" && (
        <Menu
          label={t("Видимость: {0}. {1}", label, SHOW_LABELS[show])}
          trigger={
            <>
              {show === "filled" && (
                <span className="text-xs font-normal">{t("если не пусто")}</span>
              )}
              <Icon path={show === "never" ? ICONS.hide : ICONS.show} />
            </>
          }
        >
          {(close) =>
            SHOWS.filter((item) => item !== "filled" || canBeEmpty).map((item) => (
              <MenuItem
                key={item}
                selected={item === show}
                onSelect={() => {
                  setShow(key, item);
                  close();
                }}
              >
                {SHOW_LABELS[item]}
              </MenuItem>
            ))
          }
        </Menu>
      )}
    </Reorder.Item>
  );
}
