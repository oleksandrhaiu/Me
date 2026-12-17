"use client";

import Link from "next/link";
import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Modal } from "@/components/modal";
import { useShare } from "@/components/people/share-dialog";
import { Popover, type Point } from "@/components/popover";
import { withList, withoutFolder, withoutList } from "@/lib/rules/optimistic";
import { MAX_TAB_NOTE } from "@/lib/rules/sidebar";
import type { TaskList, TodayState } from "@/lib/today/types";
import { ListDialog } from "./list-dialog";
import { BUILT_IN, tabNote, type TabKey } from "./lists";
import { useToday } from "./today-provider";
import { useSidebar } from "./use-sidebar";

export interface TabAt {
  key: TabKey;
  at: Point;
}

type Dialog =
  | { kind: "edit"; target: ComponentProps<typeof ListDialog>["target"] }
  | { kind: "note"; tab: TabKey }
  | { kind: "delete"; tab: TabKey; title: string };

/** Меню вкладки по правой кнопке и окна, которые из него открываются. */
export function TabMenu({
  tab,
  dialog,
  onDialog,
  onClose,
}: {
  tab: TabAt | null;
  dialog: Dialog | null;
  onDialog: (dialog: Dialog | null) => void;
  onClose: () => void;
}) {
  const { state } = useToday();
  const close = () => onDialog(null);
  return (
    <>
      {tab && <Items key={tab.key} tab={tab} state={state} onDialog={onDialog} onClose={onClose} />}
      {dialog?.kind === "edit" && <ListDialog target={dialog.target} onClose={close} />}
      {dialog?.kind === "note" && <NoteDialog tab={dialog.tab} onClose={close} />}
      {dialog?.kind === "delete" && <DeleteDialog tab={dialog.tab} title={dialog.title} onClose={close} />}
    </>
  );
}

export function useTabDialogs() {
  const [tab, setTab] = useState<TabAt | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  return { tab, setTab, dialog, setDialog };
}

function Items({
  tab: { key, at },
  state,
  onDialog,
  onClose,
}: {
  tab: TabAt;
  state: TodayState;
  onDialog: (dialog: Dialog) => void;
  onClose: () => void;
}) {
  const { act, setList, showToast } = useToday();
  const { setShow, moveToTop } = useSidebar();
  const share = useShare();
  const [choosing, setChoosing] = useState(false);
  const list = state.lists.find(({ id }) => key === `list:${id}`);
  const folder = state.folders.find(({ id }) => key === `folder:${id}`);
  const onlyFilled = state.sidebar.show[key] === "filled";
  const countable = key !== "done" && key !== "archive" && !folder;
  const title = list?.title ?? folder?.title ?? BUILT_IN.find((item) => item.key === key)?.label ?? key;

  const item = (
    icon: keyof typeof ICONS,
    label: ReactNode,
    onSelect: () => void,
    { opens = false, danger = false, on = false } = {},
  ) => (
    <MenuItem
      selected={false}
      onSelect={() => {
        onSelect();
        if (!opens) onClose();
      }}
    >
      <Icon path={ICONS[icon]} className={`size-4.5 ${danger ? "text-danger" : "text-muted"}`} />
      <span className={`min-w-0 flex-1 truncate ${danger ? "text-danger" : ""}`}>{label}</span>
      {on && <Icon path={ICONS.check} className="size-4 text-primary" />}
      {opens && <Icon path={ICONS.next} className="size-3.5 text-muted" />}
    </MenuItem>
  );
  const line = <hr className="my-1.5 border-white/8" />;

  function copy(source: TaskList) {
    const listId = crypto.randomUUID();
    const next = { ...source, id: listId, title: `${source.title.slice(0, 52)}, копия` };
    act("POST", `/api/lists/${source.id}/copy`, { listId }, withList(next));
    setList(`list:${listId}`);
    showToast({ id: "copy", title: "Копия готова", body: source.title });
  }

  function moveTo(source: TaskList, folderId: string | null) {
    const next = { ...source, folderId };
    act("PATCH", `/api/lists/${source.id}`, next, withList(next));
    onClose();
  }

  if (choosing && list) {
    return (
      <Popover label="Папка" at={at} onClose={onClose}>
        {[{ id: null, title: "Без папки", emoji: null }, ...state.folders].map((option) => (
          <MenuItem
            key={option.id ?? "none"}
            selected={option.id === list.folderId}
            onSelect={() => moveTo(list, option.id)}
          >
            <span aria-hidden className="w-4.5 text-center">
              {option.id ? (option.emoji ?? "📁") : ""}
            </span>
            <span className="min-w-0 truncate">{option.title}</span>
          </MenuItem>
        ))}
      </Popover>
    );
  }

  return (
    <Popover label={`Вкладка: ${title}`} at={at} onClose={onClose}>
      {folder &&
        item("plus", "Добавить сюда список", () =>
          onDialog({ kind: "edit", target: { kind: "list", folderId: folder.id } }),
        )}
      {list || folder
        ? item("edit", "Изменить", () =>
            onDialog({
              kind: "edit",
              target: list ? { kind: "list", item: list } : { kind: "folder", item: folder },
            }),
          )
        : item("edit", "Описание", () => onDialog({ kind: "note", tab: key }))}
      {item("up", "Поднять наверх", () => moveToTop(key))}
      {list && state.folders.length > 0 && item("folder", "В папку", () => setChoosing(true), { opens: true })}
      {list && (
        <>
          {line}
          {item("copy", "Сделать копию", () => copy(list))}
          {item("share", "Поделиться", () => share({ kind: "list", id: list.id }))}
        </>
      )}
      {line}
      {countable &&
        key !== "today" &&
        item("filter", "Прятать, когда пусто", () => setShow(key, onlyFilled ? "always" : "filled"), {
          on: onlyFilled,
        })}
      {key !== "today" &&
        item("hide", "Скрыть", () => {
          setShow(key, "never");
          showToast({ id: "hidden", title: "Вкладка скрыта", body: "Вернуть можно в настройках" });
        })}
      <Link
        href="/settings#tabs"
        onClick={onClose}
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors hover:bg-white/7"
      >
        <Icon path={ICONS.settings} className="size-4.5 text-muted" />
        Все вкладки
      </Link>
      {(list || folder) && (
        <>
          {line}
          {item("trash", "Удалить", () => onDialog({ kind: "delete", tab: key, title }), { danger: true })}
        </>
      )}
    </Popover>
  );
}

function NoteDialog({ tab, onClose }: { tab: TabKey; onClose: () => void }) {
  const { state } = useToday();
  const { setNote } = useSidebar();
  const builtIn = BUILT_IN.find(({ key }) => key === tab);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get("note"));
    setNote(tab, text.trim() === builtIn?.note ? "" : text);
    onClose();
  }

  return (
    <Modal title={builtIn?.label ?? `#${tab.slice(4)}`} onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        <input
          name="note"
          aria-label="Описание"
          placeholder="Описание"
          defaultValue={tabNote(tab, state)}
          maxLength={MAX_TAB_NOTE}
          autoComplete="off"
          autoFocus
          className="field"
        />
        <button type="submit" className="btn btn-primary py-3">
          Сохранить
        </button>
      </form>
    </Modal>
  );
}

function DeleteDialog({ tab, title, onClose }: { tab: TabKey; title: string; onClose: () => void }) {
  const { act, list, setList } = useToday();
  const [kind, id] = tab.split(":");

  function remove() {
    if (kind === "folder") {
      act("DELETE", `/api/folders/${id}`, undefined, withoutFolder(id));
    } else {
      act("DELETE", `/api/lists/${id}`, undefined, withoutList(id));
      if (list === tab) setList("today");
    }
    onClose();
  }

  return (
    <Modal title={`Удалить «${title}»?`} onClose={onClose}>
      <p className="mt-2 text-muted">
        {kind === "folder" ? "Списки из папки останутся" : "Дела останутся, но уже без списка"}
      </p>
      <div className="mt-6 flex gap-2">
        <button type="button" onClick={onClose} className="btn flex-1 py-3">
          Отмена
        </button>
        <button type="button" onClick={remove} className="btn flex-1 py-3 text-danger">
          Удалить
        </button>
      </div>
    </Modal>
  );
}
