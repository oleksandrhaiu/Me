"use client";

import { t } from "@/lib/i18n";
import { Icon, ICONS } from "@/components/icon";
import { roadmapProgress, type RoadmapItem } from "@/lib/rules/roadmaps";
import { AddNode } from "./add-node";
import { LevelBadge, levelLabel } from "./level";

/** Та же карта списком: на телефоне так удобнее читать и отмечать. */
export function Outline({
  nodes,
  selectedId,
  taskNodes,
  onSelect,
  onMark,
  onAdd,
  editing,
}: {
  nodes: RoadmapItem[];
  selectedId: string | null;
  taskNodes: Set<string>;
  onSelect: (id: string) => void;
  onMark: (node: RoadmapItem) => void;
  onAdd: (title: string) => void;
  editing: boolean;
}) {
  const rows = (parentId: string | null, depth: number) =>
    nodes
      .filter((node) => node.parentId === parentId)
      .map((node) => {
        const { done, total } = roadmapProgress(nodes, node.id);
        const nested = nodes.some((item) => item.parentId === node.id);
        const full = done === total;
        return (
          <li key={node.id} className={depth === 0 ? "mt-6 first:mt-0" : ""}>
            <div
              className={`flex items-center rounded-control transition-colors hover:bg-white/5 ${
                node.id === selectedId ? "bg-primary/18" : ""
              }`}
            >
              {nested ? (
                <span className="grid size-11 shrink-0 place-items-center text-xs text-muted tabular-nums">
                  {full ? (
                    <Icon path={ICONS.check} className="size-5 text-success [stroke-width:2.4]" />
                  ) : (
                    `${done}/${total}`
                  )}
                </span>
              ) : (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={node.done}
                  aria-label={t("Изучено: {0}", node.title)}
                  onClick={() => onMark(node)}
                  className="grid size-11 shrink-0 place-items-center"
                >
                  <span
                    className={`grid size-5.5 place-items-center rounded-full border-2 transition-colors ${
                      node.done ? "border-success bg-success text-background" : "border-white/30"
                    }`}
                  >
                    {node.done && (
                      <Icon path={ICONS.check} className="size-3.5 [stroke-width:2.6]" />
                    )}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSelect(node.id)}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 py-1.5 pr-3 text-left"
              >
                <span
                  className={`min-w-0 break-words ${depth === 0 ? "text-lg font-bold" : ""} ${full ? "text-muted" : ""}`}
                >
                  {node.title}
                </span>
                {node.level && !full && (
                  <span title={levelLabel(node.level)} className="shrink-0">
                    <LevelBadge level={node.level} />
                  </span>
                )}
                {taskNodes.has(node.id) && !full && (
                  <Icon path={ICONS.list} className="ml-auto size-4 shrink-0 text-muted" />
                )}
              </button>
            </div>
            {nested && (
              <ul className="ml-5 border-l border-white/8 pl-1">{rows(node.id, depth + 1)}</ul>
            )}
          </li>
        );
      });

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 pb-8">
      <ul>{rows(null, 0)}</ul>
      {editing && <AddNode label={t("Этап")} onAdd={onAdd} />}
    </div>
  );
}
