"use client";

import { Reorder, useDragControls } from "motion/react";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { useToday } from "@/components/today/today-provider";
import { BUILT_IN, tabKeys, tabNote, tabsOf, type TabKey } from "@/components/today/lists";
import { useSidebar } from "@/components/today/use-sidebar";
import { MAX_TAB_NOTE, inOrder, type Show } from "@/lib/rules/sidebar";

interface Tab {
  key: TabKey;
  label: string;
  emoji: string | null;
  icon: string;
  nested?: boolean;
}

/** Порядок, видимость и описания вкладок в делах. */
export function TabSettings() {
  const { state } = useToday();
  const { setOrder } = useSidebar();
  const { builtIn, own, tags } = tabsOf(state);
  const groups: { title: string; tabs: Tab[] }[] = [
    { title: "Основные", tabs: builtIn.map((tab) => ({ ...tab, emoji: null })) },
    {
      title: "Списки и папки",
      tabs: own.map((item) =>
        "lists" in item
          ? { key: item.key, label: item.folder.title, emoji: item.folder.emoji, icon: ICONS.folder }
          : { key: item.key, label: item.list.title, emoji: item.list.emoji, icon: ICONS.list },
      ),
    },
    ...own.flatMap((item) =>
      "lists" in item && item.lists.length > 0
        ? [
            {
              title: `Папка «${item.folder.title}»`,
              tabs: item.lists.map(({ id, title, emoji }) => ({
                key: `list:${id}` as const,
                label: title,
                emoji,
                icon: ICONS.list,
              })),
            },
          ]
        : [],
    ),
    {
      title: "Метки",
      tabs: tags.map((tag) => ({ key: `tag:${tag}`, label: tag, emoji: null, icon: ICONS.tag })),
    },
  ];

  return (
    <section id="tabs" aria-label="Вкладки" className="flex scroll-mt-6 flex-col gap-5">
      <div>
        <h2 className="text-lg font-bold">Вкладки в делах</h2>
        <p className="text-sm text-muted">Перетащи, скрой лишнее, впиши описание</p>
      </div>
      {groups
        .filter(({ tabs }) => tabs.length > 0)
        .map(({ title, tabs }) => (
          <Group key={title} title={title} tabs={tabs} all={tabKeys(state)} onOrder={setOrder} />
        ))}
    </section>
  );
}

function Group({
  title,
  tabs,
  all,
  onOrder,
}: {
  title: string;
  tabs: Tab[];
  all: string[];
  onOrder: (order: string[]) => void;
}) {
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
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-bold text-muted">{title}</h3>
      <Reorder.Group axis="y" values={keys} onReorder={setDragged} className="-mx-2 flex flex-col">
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

function TabRow({
  tab: { key, label, emoji, icon },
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
      whileDrag={{ backgroundColor: "#282134" }}
      className={`flex items-center gap-2 rounded-control px-1 py-1 ${show === "never" ? "opacity-55" : ""}`}
    >
      <button
        type="button"
        aria-label={`Переставить: ${label}. Стрелки вверх и вниз`}
        onPointerDown={(event) => controls.start(event)}
        onKeyDown={(event) => {
          const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
          if (!by) return;
          event.preventDefault();
          onStep(by);
        }}
        className="grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center text-muted"
      >
        <Icon path={ICONS.grip} className="size-4.5 [stroke-width:2.2]" />
      </button>
      <span aria-hidden className="grid w-5 shrink-0 place-items-center text-muted">
        {emoji ?? <Icon path={icon} className="size-4.5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{label}</p>
        <input
          key={note}
          aria-label={`Описание: ${label}`}
          placeholder="Описание"
          defaultValue={note}
          maxLength={MAX_TAB_NOTE}
          autoComplete="off"
          onBlur={(event) => {
            const text = event.target.value.trim();
            setNote(key, text === usual ? "" : text);
          }}
          onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()}
          className="w-full truncate bg-transparent text-sm text-muted outline-none placeholder:text-muted/50 focus:text-foreground"
        />
      </div>
      {key === "today" ? (
        <span className="px-2 text-sm text-muted">Всегда</span>
      ) : (
        <select
          aria-label={`Видимость: ${label}`}
          value={show}
          onChange={(event) => setShow(key, event.target.value as Show)}
          className="shrink-0 rounded-lg bg-white/5 px-2 py-1.5 text-sm font-semibold"
        >
          <option value="always">Видна</option>
          {canBeEmpty && <option value="filled">Если не пусто</option>}
          <option value="never">Скрыта</option>
        </select>
      )}
    </Reorder.Item>
  );
}
