"use client";

import { useLinger } from "./use-linger";
import { t } from "@/lib/i18n";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Unfold } from "@/components/unfold";
import { ShowMore } from "@/components/show-more";
import type { Point } from "@/components/popover";
import type { TodayTask } from "@/lib/today/types";
import { useGrab } from "./drag";
import { formatShortDay } from "./format";
import { cancelFly, readyToFly } from "./fly-points";
import { listInfo, nest, overdueSince, tasksOf } from "./lists";
import { MenuLink, MoreMenu } from "./more-menu";
import { addDays } from "@/lib/rules/time";
import { useTaskActions } from "./use-task-actions";
import { useTrash } from "./use-trash";
import { useSidebar } from "./use-sidebar";
import { SectionHead, useSection } from "./section-head";
import { useStartFocus } from "./start-focus";
import { TaskRow, type Place, type RowPart, type When } from "./task-row";
import { useTaskTell } from "./task-tell";
import { useToday, type Toast } from "./today-provider";
import { hasPoints } from "@/lib/rules/prefs";

/** Длиннее этого списки меняются без анимации переезда. */
const MAX_ANIMATED = 60;

/** Отступ между блоками экрана дел (gap-4). */
export const GAP = 16;

/** Сделанных дел в блоке «Выполнено» за раз. */
const DONE_PAGE = 10;

export function TaskList({
  onMenu,
  children,
}: {
  onMenu: (id: string, at: Point, part?: RowPart) => void;
  /** Стоит между открытыми и выполненными делами. */
  children?: ReactNode;
}) {
  const {
    state,
    list,
    act,
    selectedId,
    select,
    openTask,
    picked,
    setPicked,
    showToast,
    hideToast,
  } = useToday();
  const anchor = useRef<string | null>(null);
  const startFocus = useStartFocus();
  const tell = useTaskTell();
  const grab = useGrab();
  const { setShow } = useSidebar();
  const { dayDate } = state;
  const [openClosed, toggleOpen] = useSection("tasks");
  const { tasks: all, held } = useLinger(state.tasks, list);
  const tasks = tasksOf(list, all, dayDate);
  // Сделанное уходит вниз, в свёрнутый блок «Выполнено». Его можно скрыть в настройках вкладок.
  const open = nest(
    tasks.filter((task) => !task.done),
    list === "upcoming",
  );
  const showDone = state.sidebar.show.done !== "never";
  // Свежее сделанное сверху.
  const done = showDone
    ? tasks
        .filter((task) => task.done)
        // Без времени — только что отмеченное, оно самое свежее.
        .toSorted((a, b) => (b.doneAt ?? "9").localeCompare(a.doneAt ?? "9"))
    : [];
  // «Выполнено» по умолчанию свёрнуто: внимание на открытых делах.
  const [doneClosed, toggleDone] = useSection("done", { folded: true });
  // Сделанного может быть много: показываем по 10, остальное — «Показать ещё». Другой список
  // начинает снова с десяти.
  const [doneShown, setDoneShown] = useState({ list, count: DONE_PAGE });
  const doneCount = doneShown.list === list ? doneShown.count : DONE_PAGE;
  // В своём списке и по метке дела на разные дни лежат вместе.
  const mixed = list === "all" || list.startsWith("list:") || list.startsWith("tag:");
  const byId = new Map(all.map((task) => [task.id, task]));
  const doneIds = new Set(state.tasks.filter((task) => task.done).map(({ id }) => id));
  const subtasks = Map.groupBy(
    state.tasks.filter((task) => task.parentId && !task.archived),
    (task) => task.parentId,
  );

  const order =
    tasks.length > MAX_ANIMATED
      ? ""
      : [...open.map(({ task }) => task.id), "|", ...done.map(({ id }) => id)].join();

  const toggle = useCallback(
    (task: TodayTask) => {
      act("PATCH", `/api/tasks/${task.id}`, { done: !task.done });
      if (task.done) return cancelFly(task.id);
      readyToFly(task.id);
      const toast: Toast = {
        id: `done-${task.id}`,
        title: t("Сделано"),
        undo: () => {
          cancelFly(task.id);
          act("PATCH", `/api/tasks/${task.id}`, { done: false });
          hideToast(toast.id);
        },
      };
      showToast(toast);
    },
    [act, showToast, hideToast],
  );

  // Свайпы влево. Обработчики строк не меняются, иначе от каждого действия перерисуются все.
  const { change } = useTaskActions();
  const { remove } = useTrash();
  const tomorrow = addDays(dayDate, 1);
  function postpone(task: TodayTask) {
    const day = task.day === tomorrow ? dayDate : tomorrow;
    const before = overdueSince(task, dayDate) ?? task.day;
    change(task.id, { day });
    showToast({
      id: "later",
      title: day === dayDate ? t("Перенесена на сегодня") : t("Перенесена на завтра"),
      undo: () => {
        change(task.id, { day: before });
        hideToast("later");
      },
    });
  }
  const swipes = useRef({ postpone, remove });
  useEffect(() => {
    swipes.current = { postpone, remove };
  });
  const onLater = useCallback((task: TodayTask) => swipes.current.postpone(task), []);
  const onRemove = useCallback((task: TodayTask) => void swipes.current.remove([task]), []);

  // Порядок на экране: по нему Shift выбирает все дела между двумя.
  const shown = [...open.map(({ task }) => task.id), ...done.map(({ id }) => id)];
  // Свежий выбор для обработчика нажатий: сам обработчик не меняется, и строки не
  // перерисовываются от каждого выбора.
  const latest = useRef({ picked, selectedId, shown });
  useEffect(() => {
    latest.current = { picked, selectedId, shown };
  });

  // Cmd или Ctrl — добавить дело к выбранным или убрать, Shift — все до него, просто нажатие
  // снимает выбор и открывает дело.
  const choose = useCallback(
    (id: string, how?: "add" | "range") => {
      const { picked, selectedId, shown } = latest.current;
      if (!how) {
        if (picked.length) setPicked([]);
        anchor.current = id;
        return select(id);
      }
      // Открытое дело становится первым выбранным.
      const base = picked.length ? picked : selectedId ? [selectedId] : [];
      openTask(null);
      if (how === "add" || !anchor.current || !shown.includes(anchor.current)) {
        anchor.current = id;
        return setPicked(base.includes(id) ? base.filter((item) => item !== id) : [...base, id]);
      }
      const [from, to] = [shown.indexOf(anchor.current), shown.indexOf(id)].toSorted(
        (a, b) => a - b,
      );
      setPicked([...new Set([...base, ...shown.slice(from, to + 1)])]);
    },
    [select, openTask, setPicked],
  );

  // Cmd+A или Ctrl+A выбирает все открытые дела раздела, Esc снимает выбор.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest("input, textarea, [contenteditable]");
      if (typing) return;
      if (event.key === "Escape" && picked.length) return setPicked([]);
      if (event.code !== "KeyA" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      openTask(null);
      setPicked(open.map(({ task }) => task.id));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Клик мимо дел снимает выбор. Меню и плашка выбора его не трогают: через них им и пользуются.
  const anyPicked = picked.length > 0;
  useEffect(() => {
    if (!anyPicked) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (target.closest("li.row-line, [role=dialog], [role=menu], dialog, [data-keep-peek]"))
        return;
      setPicked([]);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [anyPicked, setPicked]);

  function hideDone() {
    setShow("done", "never");
    showToast({
      id: "hidden",
      title: t("Скрыто: {0}", t("Выполнено")),
      body: t("Вернуть — в настройках"),
      undo: () => {
        hideToast("hidden");
        setShow("done", "always");
      },
    });
  }

  /** split — подзадачи стоят прямо под делом: их и так видно, счёт в строке лишний. */
  const row = (task: TodayTask, nested = false, split = false) => {
    const parts = subtasks.get(task.id);
    const isHeld = !task.done && held.has(task.id) && doneIds.has(task.id);
    const main = task.parentId ? byId.get(task.parentId) : undefined;
    const parent = nested ? undefined : main;
    const late = overdueSince(task, dayDate);
    // Срок пишем, если дело просрочено или в списке дела с разными днями. У подзадачи — только свой:
    // такой же, как у главного дела, уже написан строкой выше.
    const due = late ?? task.day;
    const same = nested && main && due === (overdueSince(main, dayDate) ?? main.day);
    const shown = same ? null : (late ?? (mixed || (nested && due !== dayDate) ? task.day : null));
    const when: When | null = shown
      ? {
          day: shown,
          text: formatShortDay(shown, dayDate, true),
          tone: late ? "late" : shown === dayDate ? "today" : "plain",
        }
      : null;
    const own =
      !list.startsWith("list:") && !nested
        ? state.lists.find(({ id }) => id === task.listId)
        : undefined;
    const place: Place | null = parent
      ? { title: parent.title, color: null, parent: true }
      : own
        ? { title: own.title, color: own.color }
        : null;
    return (
      <TaskRow
        key={task.id}
        // Галочка уже стоит, хотя строка ещё на прежнем месте.
        task={isHeld ? { ...task, done: true } : task}
        nested={nested}
        when={when}
        place={place}
        subtasks={
          parts && !split ? `${parts.filter((item) => item.done).length}/${parts.length}` : null
        }
        selected={task.id === selectedId}
        picked={picked.includes(task.id)}
        order={order}
        tell={tell?.id === task.id ? tell.text : null}
        onToggle={toggle}
        onSelect={choose}
        onMenu={onMenu}
        onFocus={task.done || isHeld ? null : startFocus}
        onGrab={grab}
        later={task.day === tomorrow ? "today" : "tomorrow"}
        onLater={onLater}
        onRemove={onRemove}
      />
    );
  };
  const heading = (key: string, text: string) => (
    <motion.li
      key={key}
      layout={order ? "position" : false}
      layoutDependency={order}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="px-3.5 pt-5 pb-1 font-bold first-letter:uppercase"
    >
      {text}
    </motion.li>
  );

  // Заголовок «Дела» нужен, только когда ниже идут привычки: иначе он повторяет вкладку.
  const titled = list === "today" && open.length > 0 && state.prefs.habitsInToday;
  return (
    <>
      <Unfold key={`open-${list}`} show={open.length > 0 || tasks.length === 0} gap={GAP}>
        <section aria-label={t("Задачи")} className="group-card">
          {tasks.length === 0 && (
            <p className="px-3.5 py-6 text-center text-muted">
              {listInfo(list, state.lists).empty}
            </p>
          )}
          {titled && (
            <SectionHead
              title={t("Задачи")}
              count={open.filter(({ task }) => !doneIds.has(task.id)).length}
              closed={openClosed}
              onToggle={toggleOpen}
            >
              {!openClosed && hasPoints(state.prefs.pointsMode) && (
                <span className="text-xs text-muted">{t("очки")}</span>
              )}
            </SectionHead>
          )}
          <Unfold show={!(titled && openClosed) && open.length > 0}>
            <ul>
              <AnimatePresence initial={false}>
                {open.flatMap(({ task, nested }, index) => {
                  const split = !nested && Boolean(open[index + 1]?.nested);
                  return list === "upcoming" && task.day !== open[index - 1]?.task.day
                    ? [
                        heading(`day-${task.day}`, formatShortDay(task.day, dayDate)),
                        row(task, nested, split),
                      ]
                    : [row(task, nested, split)];
                })}
              </AnimatePresence>
            </ul>
          </Unfold>
        </section>
      </Unfold>
      {children}
      <Unfold key={`done-${list}`} show={done.length > 0} gap={GAP}>
        <section aria-label={t("Выполнено")} className="group-card">
          <SectionHead
            title={t("Выполнено")}
            count={done.length}
            closed={doneClosed}
            onToggle={toggleDone}
          >
            <MoreMenu title={t("Выполнено")}>
              {(close) => (
                <>
                  <MenuLink href="/done" icon={ICONS.done} onClick={close}>
                    {t("Вся история")}
                  </MenuLink>
                  <MenuItem
                    selected={false}
                    onSelect={() => {
                      close();
                      hideDone();
                    }}
                  >
                    <Icon path={ICONS.hide} className="size-4.5 text-muted" />
                    {t("Скрыть")}
                  </MenuItem>
                </>
              )}
            </MoreMenu>
          </SectionHead>
          <Unfold show={!doneClosed}>
            <ul className="opacity-70">
              <AnimatePresence initial={false}>
                {done.slice(0, doneCount).map((task) => row(task))}
              </AnimatePresence>
            </ul>
          </Unfold>
          {!doneClosed && done.length > doneCount && (
            <div className="flex justify-center pt-1 pb-2">
              <ShowMore onMore={async () => setDoneShown({ list, count: doneCount + DONE_PAGE })} />
            </div>
          )}
        </section>
      </Unfold>
    </>
  );
}
