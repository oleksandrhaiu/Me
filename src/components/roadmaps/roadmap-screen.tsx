"use client";

import { AnimatePresence } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { Loading } from "@/components/people/people-page";
import { request } from "@/components/people/remote";
import { TaskPeek } from "@/components/today/task-detail";
import { useToday } from "@/components/today/today-provider";
import { withTaskPatch } from "@/lib/rules/optimistic";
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
import { useRoadmap } from "./use-roadmap";

// Холст тяжёлый, поэтому грузится только на этом экране и только в браузере.
const Canvas = dynamic(() => import("./canvas").then((module) => module.Canvas), { ssr: false });

const ROUND =
  "grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-white/7 hover:text-foreground";
const NEW_TITLES = ["Новый этап", "Новая тема", "Новый пункт"];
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
  const [editing, setEditing] = useState(false);
  const [resetting, setResetting] = useState(false);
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
    const node = add(parentId, NEW_TITLES[depth], left, place);
    setFreshId(node);
    setSelectedId(node);
  }

  function connect(parentId: string, child: string) {
    if (nodes.find((node) => node.id === child)?.parentId === parentId) return;
    if (!canMoveNode(nodes, child, parentId)) {
      return showToast({ id: "roadmap", title: "Сюда блок не перенести", tone: "error" });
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

  async function take(node: RoadmapItem, day: string | null) {
    const failure = await send("POST", `/api/roadmaps/${id}/tasks`, { nodeId: node.id, day });
    showToast(
      failure
        ? { id: "roadmap", title: failure, tone: "error" }
        : {
            id: "roadmap",
            title: day ? "Добавлено на сегодня" : "Добавлено в дела",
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
        : { id: "roadmap", title: list ? "Вкладка обновлена" : "Вкладка готова", body: map?.title },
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
          <Link href="/roadmaps" aria-label="Все карты" title="Все карты" className={ROUND}>
            <Icon path={ICONS.back} className="size-5" />
          </Link>
          <h1 className="min-w-0 truncate text-xl leading-tight font-bold">
            {map ? `${map.emoji ?? ""} ${map.title}`.trim() : "Карта"}
          </h1>
          {map && (
            <button
              type="button"
              aria-label="Изменить карту"
              title="Изменить карту"
              onClick={() => setEditing(true)}
              className={ROUND}
            >
              <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
            </button>
          )}
          {map && total > 0 && (
            <div className="flex w-full items-center gap-3 px-3 md:ml-auto md:w-auto">
              <div
                role="progressbar"
                aria-label="Изучено"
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
                {done} из {total}
              </span>
              <button
                type="button"
                onClick={() => setView(onCanvas ? "list" : "canvas")}
                className="btn px-3 text-sm"
              >
                {onCanvas ? "Списком" : "Холстом"}
              </button>
              {list && (
                <Link
                  href="/"
                  onClick={() => setList(`list:${list.id}`)}
                  className="btn px-3 text-sm max-md:hidden"
                >
                  Открыть в делах
                </Link>
              )}
              <button
                type="button"
                disabled={filling}
                onClick={() => void fill()}
                title={
                  list
                    ? "Добавить во вкладку то, чего в ней ещё нет"
                    : "Вкладка в делах: этапы — дела, темы — подзадачи"
                }
                className="btn px-3 text-sm"
              >
                {list ? "Обновить" : "В дела"}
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
              nodes={nodes}
              selectedId={selected?.id ?? null}
              taskNodes={taskNodes}
              onSelect={setSelectedId}
              onAdd={create}
              onPlace={(node, place) =>
                change(withNodePatch(node, place), "PATCH", `/nodes/${node}`, place)
              }
              onConnect={connect}
              onReset={() => setResetting(true)}
            />
            {nodes.length === 0 && (
              <p className="pointer-events-none absolute inset-0 grid place-items-center p-8 text-center text-muted">
                Нажми два раза в любом месте, появится первый этап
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
            />
          </div>
        )}
      </div>

      <AnimatePresence>
        {map && selected && (
          <TaskPeek key="peek" label="Блок" onClose={close}>
            <NodePanel
              key={selected.id}
              node={selected}
              nodes={nodes}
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
      {editing && map && (
        <RoadmapDialog
          map={map}
          onSave={save}
          onDelete={remove}
          onClose={() => setEditing(false)}
        />
      )}
      {resetting && (
        <Modal title="Разложить заново?" onClose={() => setResetting(false)}>
          <p className="mt-2 text-muted">
            Блоки вернутся на свои места, сдвинутое руками забудется.
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setResetting(false)} className="btn flex-1 py-3">
              Оставить
            </button>
            <button
              type="button"
              onClick={() => {
                setResetting(false);
                change(withoutPlaces, "DELETE", "/layout");
              }}
              className="btn btn-primary flex-1 py-3"
            >
              Разложить
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
