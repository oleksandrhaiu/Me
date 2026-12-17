"use client";

import { useState } from "react";
import { AutosaveField } from "@/components/autosave-field";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import {
  canMoveNode,
  EMPTY_NODE,
  MAX_ROADMAP_DEPTH,
  nodeDepth,
  ROADMAP_LEVELS,
  roadmapProgress,
  stageRows,
  withMove,
  withNode,
  withNodeOrder,
  withNodePatch,
  withoutNode,
  withoutPair,
  withPair,
  type RoadmapChange,
  type RoadmapItem,
} from "@/lib/rules/roadmaps";
import { AddNode } from "./add-node";
import { LevelBadge, levelLabel } from "./level";

const KINDS = ["Этап", "Тема", "Пункт"];

/** Всё о выбранном блоке: название, заметка, отметка, порядок и то, что внутри. */
export function NodePanel({
  node,
  nodes,
  change,
  onClose,
}: {
  node: RoadmapItem;
  nodes: RoadmapItem[];
  change: (guess: RoadmapChange, method: string, place: string, body?: unknown) => void;
  onClose: () => void;
}) {
  const [asking, setAsking] = useState(false);
  const place = `/nodes/${node.id}`;
  const depth = nodeDepth(nodes, node.id);
  const hasChildren = nodes.some(({ parentId }) => parentId === node.id);
  const { done, total } = roadmapProgress(nodes, node.id);
  const rows = stageRows(nodes.filter(({ parentId }) => parentId === null));
  const rowOf = (id: string | null) => rows.findIndex((row) => row.some((stage) => stage.id === id));
  const siblings = nodes.filter(({ parentId }) => parentId === node.parentId);
  // «Выше» и «ниже» — среди тех, кто стоит в том же столбце.
  const hasSides = depth === 2 && rows[rowOf(node.parentId)]?.length === 1;
  const column = hasSides ? siblings.filter(({ onLeft }) => onLeft === node.onLeft) : siblings;
  const index = column.findIndex(({ id }) => id === node.id);

  /** Где у этапа меньше тем. У остальных блоков сторон нет. */
  function lighterSide(parentId: string | null): boolean {
    if (parentId === null || nodeDepth(nodes, parentId) !== 1) return false;
    const topics = nodes.filter((item) => item.parentId === parentId);
    const left = topics.filter(({ onLeft }) => onLeft).length;
    return left < topics.length - left;
  }

  const patch = (fields: Partial<Pick<RoadmapItem, "title" | "note" | "done" | "level" | "onLeft">>) =>
    change(withNodePatch(node.id, fields), "PATCH", place, fields);

  function move(step: 1 | -1) {
    const other = column[index + step].id;
    const ids = siblings.map(({ id }) => (id === node.id ? other : id === other ? node.id : id));
    change(withNodeOrder(ids), "PATCH", "/nodes", { parentId: node.parentId, ids });
  }

  function add(title: string) {
    const child = { id: crypto.randomUUID(), title, parentId: node.id, onLeft: lighterSide(node.id) };
    change(withNode({ ...EMPTY_NODE, ...child }), "POST", "/nodes", child);
  }

  // Вложить можно в соседа выше, вынести — на место сразу после своего родителя.
  const before = column[index - 1];
  const parent = nodes.find(({ id }) => id === node.parentId);
  const inside = before && canMoveNode(nodes, node.id, before.id) ? before : null;

  function moveUnder(parentId: string | null, after?: string) {
    const ids = nodes.filter((item) => item.parentId === parentId).map(({ id }) => id);
    ids.splice(after ? ids.indexOf(after) + 1 : ids.length, 0, node.id);
    const onLeft = lighterSide(parentId);
    change(withMove(node.id, parentId, onLeft, ids), "POST", `${place}/move`, { parentId, onLeft, ids });
  }

  // Поставить рядом можно с этапом выше, если тот ещё без пары.
  const row = rowOf(node.id);
  const paired = rows[row]?.length === 2;
  const above = !paired && rows[row - 1]?.length === 1 ? rows[row - 1][0] : null;

  function remove() {
    onClose();
    change(withoutNode(node.id), "DELETE", place);
  }

  return (
    <div className="screen-in flex flex-col gap-5 p-5 md:px-8">
      <div className="-mx-2 flex items-center gap-1">
        <button
          type="button"
          aria-label="Закрыть"
          title="Закрыть"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
        >
          <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
        </button>
        <span className="text-sm text-muted">{KINDS[depth - 1]}</span>
      </div>

      <AutosaveField
        label="Название"
        value={node.title}
        onSave={(title) => patch({ title })}
        required
        maxLength={80}
        rows={1}
        className="field-quiet field-sizing-content resize-none text-2xl leading-tight font-bold"
      />

      {hasChildren ? (
        <p className="text-sm text-muted">
          Изучено {done} из {total}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => patch({ done: !node.done })}
          className={`btn py-3 ${node.done ? "" : "btn-success"}`}
        >
          {node.done ? "Снять отметку" : "Изучено"}
        </button>
      )}

      <div role="group" aria-label="Важность" className="flex flex-wrap gap-2">
        {ROADMAP_LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={node.level === level}
            onClick={() => patch({ level: node.level === level ? null : level })}
            className="btn flex items-center gap-2 px-3 text-sm text-muted aria-pressed:bg-primary/25 aria-pressed:text-foreground"
          >
            <LevelBadge level={level} />
            {levelLabel(level)}
          </button>
        ))}
      </div>

      {depth < MAX_ROADMAP_DEPTH && <AddNode label={KINDS[depth]} onAdd={add} />}

      <AutosaveField
        label="Заметка"
        value={node.note ?? ""}
        onSave={(note) => patch({ note: note || null })}
        placeholder="Заметка или ссылка"
        maxLength={2000}
        rows={4}
        className="field-quiet field-sizing-content min-h-28 resize-none"
      />

      <div className="flex gap-3">
        <button type="button" disabled={index === 0} onClick={() => move(-1)} className="btn flex-1">
          ↑ Выше
        </button>
        <button
          type="button"
          disabled={index === column.length - 1}
          onClick={() => move(1)}
          className="btn flex-1"
        >
          ↓ Ниже
        </button>
      </div>
      {hasSides && (
        <button type="button" onClick={() => patch({ onLeft: !node.onLeft })} className="btn">
          {node.onLeft ? "Перенести вправо" : "Перенести влево"}
        </button>
      )}
      {inside && (
        <button type="button" onClick={() => moveUnder(inside.id)} className="btn">
          Перенести внутрь «{inside.title}»
        </button>
      )}
      {parent && (
        <button
          type="button"
          onClick={() => moveUnder(parent.parentId, parent.id)}
          className="btn"
        >
          {depth === 2 ? "Сделать этапом" : "Сделать темой"}
        </button>
      )}
      {above && (
        <button
          type="button"
          onClick={() =>
            change(withPair([above.id, node.id]), "POST", `${place}/pair`, { with: above.id })
          }
          className="btn"
        >
          Поставить рядом с «{above.title}»
        </button>
      )}
      {paired && node.pairId && (
        <button
          type="button"
          onClick={() => change(withoutPair(node.pairId!), "DELETE", `${place}/pair`)}
          className="btn"
        >
          Поставить отдельно
        </button>
      )}
      <button
        type="button"
        onClick={() => (hasChildren ? setAsking(true) : remove())}
        className="btn text-danger"
      >
        Удалить
      </button>

      {asking && (
        <Modal title={`Удалить «${node.title}»?`} onClose={() => setAsking(false)}>
          <p className="mt-2 text-muted">Всё, что внутри, тоже удалится.</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
              Оставить
            </button>
            <button type="button" onClick={remove} className="btn flex-1 py-3 text-danger">
              Удалить
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
