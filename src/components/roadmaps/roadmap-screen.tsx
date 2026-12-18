"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { Modal } from "@/components/modal";
import { Loading } from "@/components/people/people-page";
import { request } from "@/components/people/remote";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";
import { withTaskPatch } from "@/lib/rules/optimistic";
import { sourceSlug } from "@/lib/rules/roadmap-import";
import type { Place } from "@/lib/rules/roadmap-layout";
import {
  canMoveNode,
  EMPTY_NODE,
  nodeDepth,
  roadmapProgress,
  withMove,
  withNode,
  withNodePatch,
  withoutPlaces,
  type RoadmapItem,
} from "@/lib/rules/roadmaps";
import { NodePanel } from "./node-panel";
import { Outline } from "./outline";
import { RoadmapDialog, type RoadmapName } from "./roadmap-dialog";
import { NewTopics, UpdatesDialog } from "./updates";
import { useRoadmap } from "./use-roadmap";

// Холст тяжёлый, поэтому грузится только на этом экране и только в браузере.
const Canvas = dynamic(() => import("./canvas").then((module) => module.Canvas), { ssr: false });

const ROUND =
  "grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/7 hover:text-foreground";
const newTitles = () => [t("Новый этап"), t("Новая тема"), t("Новый пункт")];
const WIDE = "(min-width: 48rem)";

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

export function RoadmapScreen({ id }: { id: string }) {
  const router = useRouter();
  const { state, act, send, setList, showToast } = useToday();
  const { map, error, change, refresh } = useRoadmap(id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Только что созданный блок: в его названии сразу стоит курсор. */
  const [freshId, setFreshId] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [editChoice, setEditing] = useState<boolean | null>(null);
  const [resetting, setResetting] = useState<{ then?: () => void } | null>(null);
  const [filling, setFilling] = useState(false);
  // На телефоне удобнее список, на компьютере — холст. Дальше как выбрал человек.
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
  const [view, setView] = useState<"canvas" | "list" | null>(null);
  const onCanvas = (view ?? (wide ? "canvas" : "list")) === "canvas";

  const close = useCallback(() => setSelectedId(null), []);
  const nodes = useMemo(() => map?.nodes ?? [], [map]);
  const selected = nodes.find((node) => node.id === selectedId);
  const { done, total } = roadmapProgress(nodes);
  // Пустую карту смотреть незачем, её сразу собирают.
  const editing = editChoice ?? map?.nodes.length === 0;
  const fromSource = useMemo(() => sourceSlug(nodes) !== null, [nodes]);
  const openTasks = state.tasks.filter((task) => task.nodeId && !task.done && !task.archived);
  const taskKey = openTasks.map(({ nodeId }) => nodeId).join();
  const taskNodes = useMemo(() => new Set(taskKey ? taskKey.split(",") : []), [taskKey]);
  const list = state.lists.find((item) => item.id === map?.listId);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  function add(parentId: string | null, title: string, onLeft: boolean, place: Place | null) {
    const node = { id: crypto.randomUUID(), title, parentId, onLeft, ...place };
    change(withNode({ ...EMPTY_NODE, ...node }), "POST", "/nodes", node);
    return node.id;
  }

  function create(parentId: string | null, onLeft: boolean, place: Place | null) {
    const depth = parentId === null ? 0 : nodeDepth(nodes, parentId);
    // Этап без места встаёт вниз, тема — туда, где тем меньше.
    const topics = nodes.filter((node) => node.parentId === parentId);
    const left =
      depth === 1 ? topics.filter((node) => node.onLeft).length * 2 < topics.length : onLeft;
    const node = add(parentId, newTitles()[depth], left, place);
    setEditing(true);
    setFreshId(node);
    setSelectedId(node);
  }

  function connect(parentId: string, child: string) {
    if (nodes.find((node) => node.id === child)?.parentId === parentId) return;
    if (!canMoveNode(nodes, child, parentId)) {
      return showToast({ id: "roadmap", title: t("Сюда блок не перенести"), tone: "error" });
    }
    const ids = nodes.filter((node) => node.parentId === parentId).map((node) => node.id);
    ids.push(child);
    change(withMove(child, parentId, false, ids), "POST", `/nodes/${child}/move`, {
      parentId,
      onLeft: false,
      ids,
    });
  }

  /** Если блок взят в дела, вместе с отметкой закрывается и дело: очки даёт оно. */
  function mark(node: RoadmapItem) {
    const next = !node.done;
    const fields = { done: next };
    change(withNodePatch(node.id, fields), "PATCH", `/nodes/${node.id}`, fields);
    const task = state.tasks.find((item) => item.nodeId === node.id && item.done !== next);
    if (task) act("PATCH", `/api/tasks/${task.id}`, fields, withTaskPatch(task.id, fields));
  }

  async function take(node: RoadmapItem, day: string) {
    const failure = await send("POST", `/api/roadmaps/${id}/tasks`, { nodeId: node.id, day });
    showToast(
      failure
        ? { id: "roadmap", title: failure, tone: "error" }
        : {
            id: "roadmap",
            title: t("Добавлено на сегодня"),
            body: node.title,
          },
    );
  }

  async function fill() {
    setFilling(true);
    const failure = await send("POST", `/api/roadmaps/${id}/tasks`, {});
    await refresh();
    setFilling(false);
    showToast(
      failure
        ? { id: "roadmap", title: failure, tone: "error" }
        : {
            id: "roadmap",
            title: list ? t("Вкладка обновлена") : t("Вкладка готова"),
            body: map?.title,
          },
    );
  }

  async function save(name: RoadmapName) {
    change((current) => ({ ...current, ...name }), "PATCH", "", name);
    return null;
  }

  async function remove() {
    const result = await request("DELETE", `/api/roadmaps/${id}`);
    if (result.error === null) router.push("/roadmaps");
    return result.error;
  }

  return (
    <>
      <div className="relative flex h-[calc(100dvh-6rem-env(safe-area-inset-top))] flex-col md:h-full">
        <header className="z-10 flex flex-wrap items-center gap-x-1 gap-y-2 px-2 py-2 md:px-5 md:py-3">
          <Link
            href="/roadmaps"
            aria-label={t("Все карты")}
            title={t("Все карты")}
            className={ROUND}
          >
            <Icon path={ICONS.back} className="size-5" />
          </Link>
          <h1 className="min-w-0 truncate text-xl leading-tight font-bold">
            {map ? `${map.emoji ?? ""} ${map.title}`.trim() : t("Карта")}
          </h1>
          {map && (
            <Menu
              label={t("Ещё")}
              trigger={<Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />}
            >
              {(close) => {
                const item = (name: string, action: () => void) => (
                  <MenuItem
                    key={name}
                    selected={false}
                    onSelect={() => {
                      close();
                      action();
                    }}
                  >
                    {name}
                  </MenuItem>
                );
                return [
                  item(onCanvas ? t("Показать списком") : t("Показать картой"), () =>
                    setView(onCanvas ? "list" : "canvas"),
                  ),
                  list &&
                    item(t("Открыть вкладку в делах"), () => {
                      setList(`list:${list.id}`);
                      router.push("/");
                    }),
                  total > 0 &&
                    item(
                      list ? t("Дополнить вкладку в делах") : t("Сделать вкладкой в делах"),
                      () => {
                        if (!filling) void fill();
                      },
                    ),
                  fromSource && item(t("Сверить с roadmap.sh"), () => setComparing(true)),
                  item(t("Название и удаление"), () => setNaming(true)),
                ];
              }}
            </Menu>
          )}
          {map && (
            <div className="ml-auto flex items-center gap-3 max-md:w-full max-md:px-3">
              {fromSource && <NewTopics id={id} onOpen={() => setComparing(true)} />}
              {total > 0 && (
                <>
                  <div
                    role="progressbar"
                    aria-label={t("Изучено")}
                    aria-valuenow={done}
                    aria-valuemin={0}
                    aria-valuemax={total}
                    className="h-2 w-28 overflow-hidden rounded-full bg-white/10 max-md:flex-1"
                  >
                    <div
                      style={{ transform: `scaleX(${done / total})` }}
                      className="h-full origin-left rounded-full bg-success transition-transform duration-500"
                    />
                  </div>
                  <span className="text-sm text-muted tabular-nums">
                    {t("{0} из {1}", done, total)}
                  </span>
                </>
              )}
              <button
                type="button"
                onClick={() => setEditing(!editing)}
                className={`btn ml-auto px-4 text-sm ${editing ? "btn-primary" : ""}`}
              >
                {editing ? t("Готово") : t("Изменить")}
              </button>
            </div>
          )}
        </header>
        {!map ? (
          <div className="px-5">
            <Loading error={error} />
          </div>
        ) : onCanvas ? (
          <div className="relative min-h-0 flex-1">
            <Canvas
              id={id}
              nodes={nodes}
              selectedId={selected?.id ?? null}
              taskNodes={taskNodes}
              onSelect={setSelectedId}
              onAdd={create}
              onPlace={(node, place) =>
                change(withNodePatch(node, place), "PATCH", `/nodes/${node}`, place)
              }
              onConnect={connect}
              onReset={(then) => setResetting({ then })}
              editing={editing}
              onMark={mark}
            />
            {nodes.length === 0 && (
              <p className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-muted">
                {t("Нажми два раза в любом месте, появится первый этап")}
              </p>
            )}
          </div>
        ) : (
          <div className="pane min-h-0 flex-1 overflow-y-auto px-3 pt-2 md:px-8">
            <Outline
              nodes={nodes}
              selectedId={selected?.id ?? null}
              taskNodes={taskNodes}
              onSelect={setSelectedId}
              onMark={mark}
              onAdd={(title) => void add(null, title, false, null)}
              editing={editing}
            />
          </div>
        )}
      </div>

      <AnimatePresence>
        {map && selected && (
          <TaskPeek key="peek" label={t("Блок")} onClose={close}>
            <NodePanel
              key={selected.id}
              node={selected}
              nodes={nodes}
              editing={editing}
              onEdit={() => setEditing(true)}
              fresh={selected.id === freshId}
              inTasks={taskNodes.has(selected.id)}
              change={change}
              onMark={() => mark(selected)}
              onTake={(day) => take(selected, day)}
              onClose={close}
            />
          </TaskPeek>
        )}
      </AnimatePresence>
      {comparing && <UpdatesDialog id={id} onAdded={refresh} onClose={() => setComparing(false)} />}
      {naming && map && (
        <RoadmapDialog map={map} onSave={save} onDelete={remove} onClose={() => setNaming(false)} />
      )}
      {resetting && (
        <Modal title={t("Вернуть блоки на места?")} onClose={() => setResetting(null)}>
          <p className="mt-2 text-muted">{t("Всё, что ты сдвинул руками, забудется.")}</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setResetting(null)} className="btn flex-1 py-3">
              {t("Оставить")}
            </button>
            <button
              type="button"
              onClick={() => {
                setResetting(null);
                change(withoutPlaces, "DELETE", "/layout");
                resetting.then?.();
              }}
              className="btn btn-primary flex-1 py-3"
            >
              {t("Вернуть")}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
