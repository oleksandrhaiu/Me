"use client";

import { AnimatePresence } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Loading } from "@/components/people/people-page";
import { request } from "@/components/people/remote";
import { TaskPeek } from "@/components/today/task-detail";
import { EMPTY_NODE, ROADMAP_LEVELS, roadmapProgress, withNode } from "@/lib/rules/roadmaps";
import { Board } from "./board";
import { LevelBadge, levelLabel } from "./level";
import { NodePanel } from "./node-panel";
import { ProgressRing } from "./progress-ring";
import { RoadmapDialog, type RoadmapName } from "./roadmap-dialog";
import { useRoadmap } from "./use-roadmap";

const ROUND =
  "grid size-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground";

export function RoadmapScreen({ id }: { id: string }) {
  const router = useRouter();
  const { map, error, change } = useRoadmap(id);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const close = useCallback(() => setSelectedId(null), []);
  const selected = map?.nodes.find((node) => node.id === selectedId);
  const { done, total } = roadmapProgress(map?.nodes ?? []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);

  function add(parentId: string | null, title: string, onLeft: boolean) {
    const node = { id: crypto.randomUUID(), title, parentId, onLeft };
    change(withNode({ ...EMPTY_NODE, ...node }), "POST", "/nodes", node);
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
      {/* Открытый блок не накрывает карту, а отодвигает её. */}
      <div
        className={`pane p-4 transition-[padding] duration-240 ease-out md:h-full md:p-8 ${
          selected ? "xl:pr-[calc(28rem+2rem)]" : ""
        }`}
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-8">
          <header className="flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <Link href="/roadmaps" aria-label="Все карты" title="Все карты" className={`${ROUND} -ml-2`}>
                <Icon path={ICONS.back} className="size-5" />
              </Link>
              <h1 className="min-w-0 text-2xl leading-tight font-bold break-words">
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
            </div>
            {map && total > 0 && (
              <section aria-label="Прогресс" className="card flex flex-wrap items-center gap-5 p-5">
                <ProgressRing done={done} total={total} />
                <div>
                  <h2 className="text-lg font-bold">Прогресс</h2>
                  <p className="text-muted">
                    Изучено {done} из {total}
                  </p>
                </div>
                {map.nodes.some(({ level }) => level) && (
                  <ul aria-label="Значки" className="flex flex-col gap-1.5 text-sm text-muted sm:ml-auto">
                    {ROADMAP_LEVELS.map((level) => (
                      <li key={level} className="flex items-center gap-2">
                        <LevelBadge level={level} />
                        {levelLabel(level)}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </header>
          {map ? (
            <Board
              nodes={map.nodes}
              selectedId={selected?.id ?? null}
              onSelect={(node) => setSelectedId(node === selectedId ? null : node)}
              onAdd={add}
            />
          ) : (
            <Loading error={error} />
          )}
        </div>
      </div>

      <AnimatePresence>
        {map && selected && (
          <TaskPeek key="peek" label="Блок" onClose={close}>
            <NodePanel
              key={selected.id}
              node={selected}
              nodes={map.nodes}
              change={change}
              onClose={close}
            />
          </TaskPeek>
        )}
      </AnimatePresence>
      {editing && map && (
        <RoadmapDialog map={map} onSave={save} onDelete={remove} onClose={() => setEditing(false)} />
      )}
    </>
  );
}
