"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { AutosaveField } from "@/components/autosave-field";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { useToday } from "@/components/today/today-provider";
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

const kinds = () => [t("Этап"), t("Тема"), t("Пункт")];

/** Всё о выбранном блоке: название, заметка, отметка, порядок и то, что внутри. */
export function NodePanel({
  node,
  nodes,
  editing,
  onEdit,
  fresh,
  inTasks,
  change,
  onMark,
  onTake,
  onClose,
}: {
  node: RoadmapItem;
  nodes: RoadmapItem[];
  editing: boolean;
  onEdit: () => void;
  fresh: boolean;
  inTasks: boolean;
  change: (guess: RoadmapChange, method: string, place: string, body?: unknown) => void;
  onMark: () => void;
  /** Взять блок в дела на этот день. */
  onTake: (day: string) => Promise<void>;
  onClose: () => void;
}) {
  const { state } = useToday();
  const [asking, setAsking] = useState(false);
  const [taking, setTaking] = useState(false);
  const place = `/nodes/${node.id}`;
  const depth = nodeDepth(nodes, node.id);
  const hasChildren = nodes.some(({ parentId }) => parentId === node.id);
  const { done, total } = roadmapProgress(nodes, node.id);
  const rows = stageRows(nodes.filter(({ parentId }) => parentId === null));
  const rowOf = (id: string | null) =>
    rows.findIndex((row) => row.some((stage) => stage.id === id));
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

  const patch = (fields: Partial<Pick<RoadmapItem, "title" | "note" | "level" | "onLeft">>) =>
    change(withNodePatch(node.id, fields), "PATCH", place, fields);

  function move(step: 1 | -1) {
    const other = column[index + step].id;
    const ids = siblings.map(({ id }) => (id === node.id ? other : id === other ? node.id : id));
    change(withNodeOrder(ids), "PATCH", "/nodes", { parentId: node.parentId, ids });
  }

  function add(title: string) {
    const child = {
      id: crypto.randomUUID(),
      title,
      parentId: node.id,
      onLeft: lighterSide(node.id),
    };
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
    change(withMove(node.id, parentId, onLeft, ids), "POST", `${place}/move`, {
      parentId,
      onLeft,
      ids,
    });
  }

  // Поставить рядом можно с этапом выше, если тот ещё без пары.
  const row = rowOf(node.id);
  const paired = rows[row]?.length === 2;
  const above = !paired && rows[row - 1]?.length === 1 ? rows[row - 1][0] : null;

  async function take(day: string) {
    setTaking(true);
    await onTake(day);
    setTaking(false);
  }

  const links = [...new Set(node.note?.match(/https?:\/\/[^\s<>"]+/g) ?? [])];

  function remove() {
    onClose();
    change(withoutNode(node.id), "DELETE", place);
  }

  const top = (
    <div className="-mx-2 flex items-center gap-1">
      <button
        type="button"
        aria-label={t("Закрыть")}
        title={t("Закрыть")}
        onClick={onClose}
        className="grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-white/7 hover:text-foreground"
      >
        <Icon path={ICONS.close} className="size-4.5 max-md:rotate-90" />
      </button>
      <span className="text-sm text-muted">{kinds()[depth - 1]}</span>
    </div>
  );

  if (!editing) {
    const text = node.note?.replace(/https?:\/\/[^\s<>"]+/g, "").trim();
    return (
      <div className="screen-in flex flex-col gap-5 p-5 md:px-8">
        {top}
        <h2 className="text-2xl leading-tight font-bold break-words">{node.title}</h2>
        {node.level && (
          <p className="-mt-2 flex items-center gap-2 text-sm text-muted">
            <LevelBadge level={node.level} />
            {levelLabel(node.level)}
          </p>
        )}
        {text && <p className="leading-relaxed break-words whitespace-pre-line">{text}</p>}
        {links.length > 0 && (
          <ul className="flex flex-col gap-1">
            {links.map((link) => (
              <li key={link}>
                <a
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center gap-2 text-primary hover:underline"
                >
                  <Icon path={ICONS.link} className="size-4 shrink-0" />
                  <span className="truncate">
                    {link.startsWith("https://roadmap.sh/")
                      ? t("Материалы на roadmap.sh")
                      : link.replace(/^https?:\/\/(www\.)?/, "")}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}

        {hasChildren ? (
          <p className="text-sm text-muted">{t("Изучено {0} из {1}", done, total)}</p>
        ) : (
          <button
            type="button"
            onClick={onMark}
            className={`btn py-3 ${node.done ? "" : "btn-success"}`}
          >
            {node.done ? t("Снять отметку") : t("Изучено")}
          </button>
        )}

        {done < total &&
          (inTasks ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Icon path={ICONS.list} className="size-4" />
              {t("Уже в делах")}
            </p>
          ) : (
            <button
              type="button"
              disabled={taking}
              onClick={() => void take(state.dayDate)}
              className="btn py-3"
            >
              {t("В дела на сегодня")}
            </button>
          ))}

        <button
          type="button"
          onClick={onEdit}
          className="min-h-11 self-center px-4 text-sm font-semibold text-muted transition-colors hover:text-foreground"
        >
          {t("Изменить")}
        </button>
      </div>
    );
  }

  return (
    <div className="screen-in flex flex-col gap-5 p-5 md:px-8">
      {top}

      <AutosaveField
        label={t("Название")}
        value={node.title}
        onSave={(title) => patch({ title })}
        required
        maxLength={80}
        rows={1}
        fresh={fresh}
        className="field-quiet field-sizing-content resize-none text-2xl leading-tight font-bold"
      />

      <div role="group" aria-label={t("Важность")} className="flex flex-wrap gap-2">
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

      {depth < MAX_ROADMAP_DEPTH && <AddNode label={kinds()[depth]} onAdd={add} />}

      <AutosaveField
        label={t("Заметка")}
        value={node.note ?? ""}
        onSave={(note) => patch({ note: note || null })}
        placeholder={t("Заметка или ссылка")}
        maxLength={2000}
        rows={4}
        className="field-quiet field-sizing-content min-h-28 resize-none"
      />

      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
          <Icon path={ICONS.next} className="size-4 transition-transform group-open:rotate-90" />
          {t("Переставить")}
        </summary>
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex gap-3">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => move(-1)}
              className="btn flex-1"
            >
              {t("↑ Выше")}
            </button>
            <button
              type="button"
              disabled={index === column.length - 1}
              onClick={() => move(1)}
              className="btn flex-1"
            >
              {t("↓ Ниже")}
            </button>
          </div>
          {hasSides && (
            <button type="button" onClick={() => patch({ onLeft: !node.onLeft })} className="btn">
              {node.onLeft ? t("Перенести вправо") : t("Перенести влево")}
            </button>
          )}
          {inside && (
            <button type="button" onClick={() => moveUnder(inside.id)} className="btn">
              {t("Перенести внутрь «{0}»", inside.title)}
            </button>
          )}
          {parent && (
            <button
              type="button"
              onClick={() => moveUnder(parent.parentId, parent.id)}
              className="btn"
            >
              {depth === 2 ? t("Сделать этапом") : t("Сделать темой")}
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
              {t("Поставить рядом с «{0}»", above.title)}
            </button>
          )}
          {paired && node.pairId && (
            <button
              type="button"
              onClick={() => change(withoutPair(node.pairId!), "DELETE", `${place}/pair`)}
              className="btn"
            >
              {t("Поставить отдельно")}
            </button>
          )}
        </div>
      </details>
      <button
        type="button"
        onClick={() => (hasChildren ? setAsking(true) : remove())}
        className="btn text-danger"
      >
        {t("Удалить")}
      </button>

      {asking && (
        <Modal title={t("Удалить «{0}»?", node.title)} onClose={() => setAsking(false)}>
          <p className="mt-2 text-muted">{t("Всё, что внутри, тоже удалится.")}</p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
              {t("Оставить")}
            </button>
            <button type="button" onClick={remove} className="btn flex-1 py-3 text-danger">
              {t("Удалить")}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
