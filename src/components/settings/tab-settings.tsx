"use client";

import { t } from "@/lib/i18n";
import { Reorder, useDragControls } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { useToday } from "@/components/today/today-provider";
import {
  BUILT_IN,
  canHideGroup,
  isGroupHidden,
  tabKeys,
  tabNote,
  tabsOf,
  type GroupKey,
  type TabKey,
} from "@/components/today/lists";
import { useSidebar } from "@/components/today/use-sidebar";
import { MAX_TAB_NOTE, SHOWS, inOrder, type Show } from "@/lib/rules/sidebar";
import { ListMark } from "@/components/today/list-mark";
import type { ListColor } from "@/lib/rules/list-color";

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

interface Tab {
  key: TabKey;
  label: string;
  /** Свой список или папка — значок своего цвета, остальное — обычная иконка. */
  mark?: { kind: "list" | "folder"; color: ListColor | null };
  icon: string;
  nested?: boolean;
}

/** Порядок, видимость и описания вкладок в делах. */
export function TabSettings() {
  const { state } = useToday();
  const { setOrder } = useSidebar();
  const { builtIn, own, tags } = tabsOf(state);
  const groups: { title: string; tabs: Tab[]; group?: GroupKey }[] = [
    { title: t("Основные"), tabs: builtIn },
    {
      title: t("Списки и папки"),
      group: "group:lists",
      tabs: own.map((item) =>
        "lists" in item
          ? {
              key: item.key,
              label: item.folder.title,
              mark: { kind: "folder" as const, color: item.folder.color },
              icon: ICONS.folder,
            }
          : {
              key: item.key,
              label: item.list.title,
              mark: { kind: "list" as const, color: item.list.color },
              icon: ICONS.list,
            },
      ),
    },
    ...own.flatMap((item) =>
      "lists" in item && item.lists.length > 0
        ? [
            {
              title: t("Папка «{0}»", item.folder.title),
              tabs: item.lists.map(({ id, title, color }) => ({
                key: `list:${id}` as const,
                label: title,
                mark: { kind: "list" as const, color },
                icon: ICONS.list,
              })),
            },
          ]
        : [],
    ),
    {
      title: t("Метки"),
      group: "group:tags",
      tabs: tags.map((tag) => ({ key: `tag:${tag}`, label: tag, icon: ICONS.tag })),
    },
  ];

  return (
    <section id="tabs" aria-label={t("Вкладки")} className="flex scroll-mt-6 flex-col gap-5 pt-2">
      <h3 className="section-title">{t("Вкладки в задачах")}</h3>
      {groups
        .filter(({ tabs, group }) => tabs.length > 0 || group)
        .map(({ title, tabs, group }) => (
          <Group
            key={title}
            title={title}
            group={group}
            tabs={tabs}
            all={tabKeys(state)}
            onOrder={setOrder}
          />
        ))}
    </section>
  );
}

function Group({
  title,
  group,
  tabs,
  all,
  onOrder,
}: {
  title: string;
  /** Группу можно спрятать целиком. */
  group?: GroupKey;
  tabs: Tab[];
  all: string[];
  onOrder: (order: string[]) => void;
}) {
  const { state } = useToday();
  // Пока тащат, порядок живёт здесь. На сервер он уходит, когда вкладку отпустили.
  const [dragged, setDragged] = useState<string[] | null>(null);
  const keys = dragged ?? tabs.map(({ key }) => key);
  const ordered = inOrder(tabs, ({ key }) => key, keys);

  const commit = (next: string[]) => {
    const places = [...next];
    onOrder(all.map((key) => (next.includes(key) ? places.shift()! : key)));
    setDragged(null);
  };
  const step = (key: string, by: number) => {
    const index = keys.indexOf(key);
    if (index + by < 0 || index + by >= keys.length) return;
    commit(keys.toSpliced(index, 1).toSpliced(index + by, 0, key));
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between pr-1 pl-4">
        <h4 className="group-title">{title}</h4>
        {group && canHideGroup(group, state) && <GroupShow group={group} title={title} />}
      </div>
      <Reorder.Group axis="y" values={keys} onReorder={setDragged} className="group-card">
        {ordered.map((tab) => (
          <TabRow
            key={tab.key}
            tab={tab}
            onStep={(by) => step(tab.key, by)}
            onDrop={() => dragged && commit(dragged)}
          />
        ))}
      </Reorder.Group>
    </div>
  );
}

function GroupShow({ group, title }: { group: GroupKey; title: string }) {
  const { state } = useToday();
  const { setGroupHidden } = useSidebar();
  const hidden = isGroupHidden(group, state);
  const label = hidden ? t("Показать: {0}", title) : t("Скрыть: {0}", title);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setGroupHidden(group, !hidden)}
      className="icon-btn"
    >
      <Icon path={hidden ? ICONS.hide : ICONS.show} />
    </button>
  );
}

function TabRow({
  tab: { key, label, mark, icon },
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
  const canBeEmpty = key !== "done" && key !== "archive" && !key.startsWith("folder:");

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
          {mark ? (
            <ListMark kind={mark.kind} color={mark.color} className="size-4" />
          ) : (
            <Icon path={icon} />
          )}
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
