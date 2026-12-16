"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { Modal } from "@/components/modal";
import { formatShortDay } from "@/components/today/format";
import { LISTS, homeOf, withEmoji, type ListKey } from "@/components/today/lists";
import { useToday } from "@/components/today/today-provider";
import { withTask } from "@/lib/rules/optimistic";

interface Command {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

const MAX_TASKS = 8;

/** Поиск по делам и быстрые команды: ⌘K или Ctrl+K с любого экрана. */
export function CommandMenu({ button }: { button: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      // По коду клавиши: в русской раскладке event.key будет «л».
      if (event.code !== "KeyK" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      // Поверх другого окна поиск не открываем.
      setOpen((current) => !current && !document.querySelector("dialog[open]"));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      {button && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-control border border-white/8 bg-white/4 px-3 py-2 text-sm text-muted transition-colors hover:bg-white/8 hover:text-foreground"
        >
          <svg
            aria-hidden
            viewBox="0 0 16 16"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path d="m10.5 10.5 3 3M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10Z" />
          </svg>
          Найти или добавить
          <kbd className="ml-auto font-mono text-xs">⌘K</kbd>
        </button>
      )}
      {/* На узком экране колонка с кнопкой скрыта, поэтому окно живёт вне её. */}
      {open && createPortal(<CommandDialog onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function CommandDialog({ onClose }: { onClose: () => void }) {
  const { state, act, setList, openTask } = useToday();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const active = useRef<HTMLButtonElement>(null);
  const text = query.trim();
  const matches = (label: string) => label.toLowerCase().includes(text.toLowerCase());

  const openList = (key: ListKey) => {
    setList(key);
    router.push("/");
  };
  const commands: Command[] = [
    ...state.tasks
      .filter((task) => text && !task.archived && (task.day ?? state.dayDate) >= state.dayDate && matches(task.title))
      .slice(0, MAX_TASKS)
      .map((task) => ({
        id: task.id,
        label: task.title,
        hint: task.done ? "Сделано" : formatShortDay(task.day, state.dayDate),
        run: () => {
          openList(homeOf(task, state.dayDate));
          openTask(task.id);
        },
      })),
    ...(text
      ? [
          {
            id: "add",
            label: `Добавить «${text}»`,
            hint: "Сегодня",
            run: () => {
              const task = {
                id: crypto.randomUUID(),
                title: text,
                difficulty: "medium" as const,
                priority: 0 as const,
                day: state.dayDate,
              };
              act("POST", "/api/tasks", task, withTask(task));
              openList("today");
            },
          },
        ]
      : []),
    ...[
      ...LISTS,
      ...state.lists.map((item) => ({ key: `list:${item.id}` as const, label: withEmoji(item) })),
    ].map(({ key, label }) => ({
      id: key,
      label,
      hint: "Список",
      run: () => openList(key),
    })).filter(({ label }) => matches(label)),
    ...[
      { id: "/focus", label: "Фокус" },
      { id: "/sleep", label: "Сон" },
      { id: "/state", label: "Состояние" },
      { id: "/games", label: "Игры" },
      { id: "/people", label: "Люди" },
      { id: "/people/chats", label: "Сообщения" },
      { id: "/progress", label: "Прогресс" },
      { id: "/done", label: "Выполненные" },
      { id: "/archive", label: "Архив" },
      { id: "/settings", label: "Аккаунт и настройки" },
    ]
      .filter(({ label }) => matches(label))
      .map((screen) => ({ ...screen, hint: "Экран", run: () => router.push(screen.id) })),
  ];
  const selected = Math.min(index, commands.length - 1);

  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  function execute(command: Command | undefined) {
    if (!command) return;
    onClose();
    command.run();
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) {
      event.preventDefault();
      setIndex((selected + step + commands.length) % commands.length);
    } else if (event.key === "Enter" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      execute(commands[selected]);
    }
  }

  return (
    <Modal title="Найти или добавить" onClose={onClose}>
      <input
        role="combobox"
        aria-expanded
        aria-controls="commands"
        aria-activedescendant={commands[selected] && `command-${commands[selected].id}`}
        aria-label="Найти или добавить"
        autoFocus
        value={query}
        maxLength={200}
        onChange={(event) => {
          setQuery(event.target.value);
          setIndex(0);
        }}
        onKeyDown={onKeyDown}
        placeholder="Дело, список или экран"
        className="field mt-4"
      />
      {/* Высота постоянная: окно не прыгает, пока меняются результаты. */}
      <div id="commands" role="listbox" aria-label="Результаты" className="pane -mx-2 mt-3 h-72">
        {commands.map((command, position) => (
          <button
            key={command.id}
            ref={position === selected ? active : undefined}
            id={`command-${command.id}`}
            type="button"
            role="option"
            aria-selected={position === selected}
            tabIndex={-1}
            onPointerMove={() => setIndex(position)}
            onClick={() => execute(command)}
            className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left ${
              position === selected ? "bg-primary/20" : ""
            }`}
          >
            <span className="min-w-0 truncate">{command.label}</span>
            <span className="shrink-0 text-xs text-muted">{command.hint}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}
