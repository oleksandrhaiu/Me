"use client";

import { Unfold } from "@/components/unfold";
import { t } from "@/lib/i18n";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { Highlight } from "@/components/highlight";
import { Icon, ICONS } from "@/components/icon";
import { useStoredSet } from "@/components/use-stored-set";
import type { ListFolder, TaskList } from "@/lib/today/types";
import { useDrag, useGrab } from "./drag";
import { GroupHead } from "./group-head";
import { isGroupHidden, openCount, tabNote, tabsOf, type ListKey, type TabKey } from "./lists";
import { TabMenu, useTabDialogs } from "./tab-menu";
import { ListMark } from "./list-mark";
import { tabPlace } from "./task-drag";
import type { ListColor } from "@/lib/rules/list-color";
import { useToday } from "./today-provider";

/** Столько нужно подержать дело над закрытой папкой, чтобы она открылась. */
const OPEN_FOLDER_MS = 450;

/** Списки дел. На компьютере колонка слева, на телефоне строки над списком. */
export function ListNav({
  horizontal = false,
  onPick,
  foot,
}: {
  horizontal?: boolean;
  /** Выбрали вкладку, пусть даже ту же самую: лист на телефоне закрывается. */
  onPick?: () => void;
  /**
   * Лист на телефоне: главные вкладки — плитками внизу, под большим пальцем, и на месте при прокрутке.
   * Сам foot (корзина) стоит перед ними.
   */
  foot?: ReactNode;
}) {
  const { state, list, setList } = useToday();
  const router = useRouter();
  const path = usePathname();
  const [closed, toggleFolder] = useStoredSet("me:closed-folders");
  const [folded, toggleGroup] = useStoredSet("me:closed-groups");
  const dialogs = useTabDialogs();
  const grab = useGrab();
  const { dragged, target } = useDrag();
  const { show } = state.sidebar;
  const listsShown = !isGroupHidden("group:lists", state);
  const tagsShown = !isGroupHidden("group:tags", state);
  const active: TabKey = path === "/" ? list : path === "/done" ? "done" : "archive";

  // Дело держат над закрытой папкой: открываем, чтобы было видно списки.
  const hovered = !horizontal && dragged?.kind === "task" ? target?.key : undefined;
  const waiting = hovered?.startsWith("folder:") ? hovered.slice("folder:".length) : null;
  const opens = waiting !== null && closed.has(waiting);
  useEffect(() => {
    if (!opens || !waiting) return;
    const timer = setTimeout(() => toggleFolder(waiting), OPEN_FOLDER_MS);
    return () => clearTimeout(timer);
  }, [opens, waiting, toggleFolder]);

  const isShown = (key: TabKey, count = 1) =>
    show[key] === "never" ? false : show[key] === "filled" ? count > 0 || key === active : true;

  /** Всё общее для вкладки: меню, перетаскивание и отметка места, куда она встанет. */
  const tabProps = (key: TabKey, label: string, across = false) => {
    const place =
      !horizontal && dragged && target?.key === key
        ? dragged.kind === "task"
          ? "into"
          : tabPlace(dragged.id, target)
        : null;
    return {
      "data-tab": key,
      "data-axis": across ? "x" : undefined,
      title: tabNote(key, state) || undefined,
      draggable: false,
      onContextMenu: (event: MouseEvent) => {
        event.preventDefault();
        dialogs.setTab({ key, at: { x: event.clientX, y: event.clientY } });
      },
      onPointerDown: (event: PointerEvent) => grab(event, { kind: "tab", id: key, label }),
      place: {
        into: "bg-primary/20 ring-2 ring-primary ring-inset",
        before: across
          ? "shadow-[-2px_0_0_var(--color-primary)]"
          : "shadow-[0_-2px_0_var(--color-primary)]",
        after: across
          ? "shadow-[2px_0_0_var(--color-primary)]"
          : "shadow-[0_2px_0_var(--color-primary)]",
        none: "",
      }[place ?? "none"],
    };
  };

  const row = (
    key: TabKey,
    label: string,
    icon: string,
    {
      chip = false,
      mark = null as { kind: "list" | "folder"; color: ListColor | null } | null,
      nested = false,
      count = 0,
    } = {},
  ) => {
    const current = key === active;
    const { place, ...props } = tabProps(key, label);
    // На телефоне все вкладки — одна прокручиваемая лента круглых кнопок высотой 40 px.
    const shape =
      chip || horizontal
        ? "h-10 shrink-0 rounded-full px-3.5 text-sm"
        : `py-1.5 pr-3 pointer-coarse:py-2.5 ${
            // Списки папки связаны с ней тонкой линией от её значка.
            nested
              ? "pl-9 before:absolute before:top-0 before:-bottom-px before:left-5 before:w-px before:bg-foreground/10"
              : "pl-3"
          }`;
    const shared = {
      ...props,
      "data-active": current,
      className: `relative flex items-center gap-2 rounded-control transition-colors select-none ${shape} ${place} ${
        current
          ? "font-semibold text-foreground"
          : "font-medium text-foreground/75 hover:text-foreground"
      }`,
      children: (
        <>
          {horizontal ? null : mark ? (
            <ListMark kind={mark.kind} color={mark.color} />
          ) : (
            <Icon
              path={icon}
              className={`size-4.5 transition-colors ${current ? "text-primary" : "text-muted"}`}
            />
          )}
          <span className={`min-w-0 truncate text-left ${horizontal ? "" : "flex-1"}`}>
            {label}
          </span>
          {count > 0 && <span className="text-xs text-muted/70 tabular-nums">{count}</span>}
        </>
      ),
    };
    return key === "done" || key === "archive" ? (
      <Link
        key={key}
        href={`/${key}`}
        onClick={onPick}
        aria-current={current ? "page" : undefined}
        {...shared}
      />
    ) : (
      <button
        key={key}
        type="button"
        aria-current={current ? "true" : undefined}
        onClick={() => {
          onPick?.();
          setList(key as ListKey);
          if (path !== "/") router.push("/");
        }}
        {...shared}
      />
    );
  };

  const { builtIn, own, tags } = tabsOf(state);
  const isPast = (key: TabKey) => key === "done" || key === "archive";
  const main = builtIn.map(({ key, label, icon }) => {
    if (isPast(key)) return null;
    const count = openCount(key as ListKey, state);
    return isShown(key, count) && row(key, label, icon, { count });
  });

  const listRow = ({ id, title, color }: TaskList, nested = false) => {
    const key = `list:${id}` as const;
    const count = openCount(key, state);
    return (
      isShown(key, count) &&
      row(key, title, ICONS.list, {
        chip: horizontal,
        mark: { kind: "list", color },
        nested,
        count,
      })
    );
  };

  const addList = (folderId?: string) =>
    dialogs.setDialog({ kind: "edit", target: { kind: "list", folderId } });

  const folderRow = (folder: ListFolder, lists: TaskList[]): ReactNode => {
    const key = `folder:${folder.id}` as const;
    if (!isShown(key)) return null;
    const open = !closed.has(folder.id);
    const { place, ...props } = tabProps(key, folder.title);
    return (
      <Fragment key={key}>
        <div
          {...props}
          className={`group/folder relative flex shrink-0 items-center rounded-control text-foreground/90 transition-colors select-none hover:text-foreground ${place} ${
            horizontal ? "text-sm" : ""
          }`}
        >
          <button
            type="button"
            aria-expanded={open}
            onClick={() => toggleFolder(folder.id)}
            className={`flex min-w-0 flex-1 items-center gap-2 text-left font-semibold ${
              horizontal ? "py-1.5 pl-3" : "py-1.5 pl-3 pointer-coarse:py-2.5"
            }`}
          >
            <ListMark kind="folder" color={folder.color} />
            <span className="min-w-0 truncate">{folder.title}</span>
            <Icon
              path={ICONS.next}
              className={`size-3.5 transition-transform duration-150 ${open ? "rotate-90" : ""}`}
            />
          </button>
          <button
            type="button"
            aria-label={t("Добавить список в папку: {0}", folder.title)}
            title={t("Добавить сюда список")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => addList(folder.id)}
            className="mr-1 grid size-8 shrink-0 place-items-center rounded-lg transition group-hover/folder:opacity-100 hover:bg-foreground/8 focus-visible:opacity-100 md:opacity-0"
          >
            <Icon path={ICONS.plus} />
          </button>
        </div>
        {horizontal && open && lists.map((item) => listRow(item, true))}
        {!horizontal && (
          <Unfold show={open}>
            <div className="flex flex-col gap-px">
              {lists.map((item) => listRow(item, true))}
              {lists.length === 0 && (
                <button
                  type="button"
                  onClick={() => addList(folder.id)}
                  className="relative rounded-control py-1.5 pr-3 pl-9 text-left text-sm text-muted transition-colors hover:text-foreground"
                >
                  {t("+ Добавить список")}
                </button>
              )}
            </div>
          </Unfold>
        )}
      </Fragment>
    );
  };

  const ownRows = own.map((item) =>
    "lists" in item ? folderRow(item.folder, item.lists) : listRow(item.list),
  );
  /** Метка в колонке — маленькая плашка в ряд: её не спутать со списком. */
  const tagChip = (key: `tag:${string}`, tag: string, count: number) => {
    const { place, ...props } = tabProps(key, tag, true);
    return (
      <button
        key={key}
        type="button"
        {...props}
        aria-current={key === active ? "true" : undefined}
        onClick={() => {
          onPick?.();
          setList(key);
          if (path !== "/") router.push("/");
        }}
        className={`flex h-7 max-w-full items-center gap-1.5 rounded-full px-2.5 text-[0.8125rem] transition-colors select-none pointer-coarse:h-11 pointer-coarse:px-4 ${place} ${
          key === active
            ? "bg-primary/20 font-semibold text-foreground"
            : "bg-foreground/5 text-foreground/75 hover:bg-foreground/10 hover:text-foreground"
        }`}
      >
        <span className="min-w-0 truncate">#{tag}</span>
        {count > 0 && <span className="text-xs text-muted/70 tabular-nums">{count}</span>}
      </button>
    );
  };
  const tagRows = tags.map((tag) => {
    const key = `tag:${tag}` as const;
    const count = openCount(key, state);
    if (!isShown(key, count)) return null;
    return horizontal
      ? row(key, `#${tag}`, ICONS.tag, { chip: true, count })
      : tagChip(key, tag, count);
  });
  const add = (className: string) => (
    <button
      type="button"
      aria-label={t("Добавить список или папку")}
      title={t("Добавить список или папку")}
      onClick={() => addList()}
      className={`relative grid shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-foreground/8 hover:text-foreground ${className}`}
    >
      <Icon path={ICONS.plus} />
    </button>
  );

  return (
    <nav aria-label={t("Списки задач")} className="flex flex-1 flex-col gap-1">
      {horizontal ? (
        <>
          <div className="relative -mx-4 flex items-center gap-1 overflow-x-auto px-4 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_88%,transparent)]">
            <Highlight className="rounded-full bg-foreground/8" />
            {main}
            {listsShown && ownRows.some(Boolean) && (
              <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-foreground/10" />
            )}
            {listsShown && ownRows}
            {tagsShown && tagRows}
            {add("size-10")}
            <Link
              href="/settings/tasks#tabs"
              aria-label={t("Настроить вкладки")}
              className="mr-8 grid size-10 shrink-0 place-items-center rounded-full text-muted"
            >
              <Icon path={ICONS.settings} />
            </Link>
          </div>
        </>
      ) : (
        <div
          className={`relative flex flex-1 flex-col gap-px ${foot === undefined ? "" : "-mt-4"}`}
        >
          <Highlight />
          {foot === undefined && main}
          {listsShown && (
            <GroupHead
              group="group:lists"
              title={t("Списки")}
              closed={folded.has("lists")}
              onToggle={() => toggleGroup("lists")}
              onAdd={() => addList()}
            />
          )}
          <Unfold show={listsShown && !folded.has("lists")}>
            <div className="flex flex-col gap-px">{ownRows}</div>
          </Unfold>
          {tagsShown && tagRows.some(Boolean) && (
            <>
              <GroupHead
                group="group:tags"
                title={t("Метки")}
                closed={folded.has("tags")}
                onToggle={() => toggleGroup("tags")}
              />
              <Unfold show={!folded.has("tags")}>
                <div className="flex flex-wrap gap-1.5 px-2 pt-1">{tagRows}</div>
              </Unfold>
            </>
          )}
        </div>
      )}
      {foot !== undefined && (
        <>
          {foot}
          <div className="sticky bottom-0 z-10 -mx-3 grid auto-cols-fr grid-flow-col gap-1.5 bg-pane px-3 pt-2 pb-3">
            {builtIn.map(({ key, label, icon }) => {
              const count = isPast(key) ? 0 : openCount(key as ListKey, state);
              if (isPast(key) || !isShown(key, count)) return null;
              const current = key === active;
              const { place, ...props } = tabProps(key, label);
              return (
                <button
                  key={key}
                  type="button"
                  {...props}
                  aria-current={current ? "true" : undefined}
                  onClick={() => {
                    onPick?.();
                    setList(key as ListKey);
                    if (path !== "/") router.push("/");
                  }}
                  className={`relative flex h-17 min-w-0 flex-col items-center justify-center gap-1.5 rounded-card px-1 text-xs font-semibold transition select-none active:scale-97 ${place} ${
                    current
                      ? "bg-primary/20 text-foreground"
                      : "bg-(--color-tile) text-foreground/75"
                  }`}
                >
                  <Icon
                    path={icon}
                    className={`size-5.5 ${current ? "text-primary" : "text-muted"}`}
                  />
                  <span className="max-w-full truncate">{label}</span>
                  {count > 0 && (
                    <span className="absolute top-1.5 right-2 text-[0.6875rem] text-muted tabular-nums">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
      <TabMenu
        tab={dialogs.tab}
        dialog={dialogs.dialog}
        onDialog={dialogs.setDialog}
        onClose={() => dialogs.setTab(null)}
      />
    </nav>
  );
}
