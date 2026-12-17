"use client";

import { useMemo, type ReactNode } from "react";
import { Icon } from "@/components/icon";
import { roadmapProgress, stageRows, type RoadmapItem } from "@/lib/rules/roadmaps";
import { AddNode } from "./add-node";
import { LevelBadge, levelLabel } from "./level";
import { Wires, type Wire } from "./wires";

const ADD = "add";
/** Столько пунктов уже удобнее читать в две колонки. */
const GRID_FROM = 4;

interface Branch {
  node: RoadmapItem;
  done: number;
  total: number;
  full: boolean;
  children: Branch[];
}

function grow(nodes: RoadmapItem[], parentId: string | null): Branch[] {
  return nodes
    .filter((node) => node.parentId === parentId)
    .map((node) => {
      const { done, total } = roadmapProgress(nodes, node.id);
      return { node, done, total, full: done === total, children: grow(nodes, node.id) };
    });
}

type Side = "left" | "right";

const SIDES = ["left", "right"] as const;

const topicSide = ({ node }: Branch): Side => (node.onLeft ? "left" : "right");
/** На развилке у каждого этапа своя сторона. */
const forkSide = (place: number): Side => (place ? "right" : "left");
const addSlot = (stageId: string, side: Side) => `${ADD}-${side}-${stageId}`;

/** Куда ведут линии от ряда вниз. Две развилки подряд идут каждая своей веткой. */
const nextOf = (next: Branch[] | undefined, place: number, forked: boolean) =>
  !next ? [ADD] : (forked && next.length > 1 ? [next[place]] : next).map(({ node }) => node.id);

/**
 * Карта: этапы по центру, темы по бокам. Когда места мало, те же блоки встают списком
 * по порядку.
 */
export function Board({
  nodes,
  selectedId,
  onSelect,
  onAdd,
}: {
  nodes: RoadmapItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdd: (parentId: string | null, title: string, onLeft: boolean) => void;
}) {
  const rows = useMemo(() => {
    const stages = new Map(grow(nodes, null).map((branch) => [branch.node.id, branch]));
    return stageRows([...stages.values()].map(({ node }) => node)).map((row) =>
      row.map(({ id }) => stages.get(id)!),
    );
  }, [nodes]);
  const wires = useMemo<Wire[]>(
    () =>
      rows
        .flatMap((row, index) =>
          row.flatMap(({ node, full, children }, place) => [
            ...nextOf(rows[index + 1], place, row.length > 1).map((to) => ({
              from: node.id,
              to,
              side: "down" as const,
              done: full,
            })),
            ...children.map((topic) => ({
              from: node.id,
              to: topic.node.id,
              side: row.length > 1 ? forkSide(place) : topicSide(topic),
              done: topic.full,
            })),
            ...(row.length > 1 ? [forkSide(place)] : SIDES).map((side) => ({
              from: node.id,
              to: addSlot(node.id, side),
              side,
              done: false,
            })),
          ]),
        )
        // Зелёные линии ложатся поверх остальных на общем участке.
        .toSorted((a, b) => Number(a.done) - Number(b.done)),
    [rows],
  );
  const block = (branch: Branch, kind: Kind) => (
    <Block
      key={branch.node.id}
      branch={branch}
      kind={kind}
      selected={branch.node.id === selectedId}
      onSelect={onSelect}
    />
  );
  const topicBlock = (topic: Branch, index: number, narrow: boolean) => (
    <div
      key={topic.node.id}
      data-wire={topic.node.id}
      style={{ order: index }}
      className="relative @max-3xl:ml-5"
    >
      {topic.children.length === 0 ? (
        block(topic, "topic")
      ) : (
        <div
          className={`rounded-2xl border border-dashed bg-background p-2 ${
            topic.full ? "border-success/70" : "border-primary/60"
          }`}
        >
          {block(topic, "group")}
          {/* Последний пункт без пары занимает всю ширину. */}
          <div
            className={`mt-1 grid gap-2 ${
              topic.children.length < GRID_FROM
                ? ""
                : narrow
                  ? "grid-cols-2 @3xl:@max-5xl:grid-cols-1 [&>:last-child:nth-child(odd)]:col-span-full"
                  : "grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-full"
            }`}
          >
            {topic.children.map((item) => block(item, "item"))}
          </div>
        </div>
      )}
    </div>
  );
  // Тема встаёт туда, где её вписали. В списке на телефоне сторон нет, там хватает одного поля.
  const addTopic = ({ node, children }: Branch, side: Side, only = false) => (
    <div
      key={ADD}
      data-wire={addSlot(node.id, side)}
      style={{ order: children.length }}
      className={`relative @max-3xl:ml-5 ${side === "left" && !only ? "@max-3xl:hidden" : ""}`}
    >
      <AddNode
        label="Тема"
        to={node.title}
        quiet
        onAdd={(title) => onAdd(node.id, title, side === "left")}
      />
    </div>
  );
  const column = (side: Side, place: string, topics: ReactNode) => (
    <div
      key={side}
      className={`contents @3xl:row-start-1 @3xl:flex @3xl:w-full @3xl:max-w-68 @3xl:flex-col @3xl:gap-2.5 ${place} ${
        side === "left" ? "@3xl:justify-self-end" : ""
      }`}
    >
      {topics}
    </div>
  );

  return (
    <div className="@container">
      <div className="relative flex flex-col gap-7 @3xl:gap-12">
        <Wires wires={wires} />
        {rows.map((row) =>
          row.length === 1 ? (
            <section
              key={row[0].node.id}
              aria-label={row[0].node.title}
              className="flex flex-col gap-2.5 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_13.75rem_minmax(0,1fr)] @3xl:items-center @3xl:gap-x-12"
            >
              <div data-wire={row[0].node.id} className="relative @3xl:col-start-2 @3xl:row-start-1">
                {block(row[0], "stage")}
              </div>
              {SIDES.map((side) =>
                column(
                  side,
                  side === "left" ? "@3xl:col-start-1" : "@3xl:col-start-3",
                  <>
                    {row[0].children.map(
                      (topic, index) => topicSide(topic) === side && topicBlock(topic, index, false),
                    )}
                    {addTopic(row[0], side)}
                  </>,
                ),
              )}
            </section>
          ) : (
            // Развилка: у левого этапа все темы слева, у правого — справа.
            <div
              key={row[0].node.id}
              className="flex flex-col gap-7 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_10.5rem_10.5rem_minmax(0,1fr)] @3xl:items-center @3xl:gap-x-10"
            >
              {row.map((stage, place) => (
                <section
                  key={stage.node.id}
                  aria-label={stage.node.title}
                  className="flex flex-col gap-2.5 @3xl:contents"
                >
                  <div
                    data-wire={stage.node.id}
                    className={`relative @3xl:row-start-1 ${place ? "@3xl:col-start-3" : "@3xl:col-start-2"}`}
                  >
                    {block(stage, "stage")}
                  </div>
                  {column(
                    forkSide(place),
                    place ? "@3xl:col-start-4" : "@3xl:col-start-1",
                    <>
                      {stage.children.map((topic, index) => topicBlock(topic, index, true))}
                      {addTopic(stage, forkSide(place), true)}
                    </>,
                  )}
                </section>
              ))}
            </div>
          ),
        )}
        <div data-wire={ADD} className="relative w-full self-center @3xl:w-55">
          <AddNode label="Этап" onAdd={(title) => onAdd(null, title, false)} />
        </div>
      </div>
    </div>
  );
}

type Kind = "stage" | "topic" | "group" | "item";

const SIZE: Record<Kind, string> = {
  stage: "min-h-13 px-4 py-2 font-extrabold",
  topic: "min-h-11 px-4 py-2 font-semibold",
  group: "min-h-10 px-3 py-1.5 font-extrabold",
  item: "min-h-11 px-3 py-1.5 text-[0.9375rem] font-semibold @3xl:min-h-9.5",
};
const LOOK: Record<Kind, string> = {
  stage: "border-primary bg-[#2b2143] hover:bg-[#35294f]",
  topic: "border-white/10 bg-surface hover:bg-raised",
  group: "border-transparent hover:bg-raised",
  item: "border-white/10 bg-surface hover:bg-raised",
};

/** Первая строка заметки видна прямо на карте. */
const caption = (note: string | null) => note?.split("\n", 1)[0].trim();

function Block({
  branch: { node, done, total, full, children },
  kind,
  selected,
  onSelect,
}: {
  branch: Branch;
  kind: Kind;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const note = caption(node.note);
  return (
    <button
      type="button"
      data-node={node.id}
      aria-pressed={selected}
      onClick={() => onSelect(node.id)}
      className={`relative flex size-full flex-col items-center justify-center rounded-control border text-center transition-colors aria-pressed:border-primary aria-pressed:ring-3 aria-pressed:ring-primary/25 ${SIZE[kind]} ${
        full && kind !== "group" ? "border-success/45 bg-[#1c2a26] hover:bg-[#22342e]" : LOOK[kind]
      }`}
    >
      {!full && node.level && (
        <>
          <LevelBadge level={node.level} className="absolute -top-1.5 -left-1.5" />
          <span className="sr-only">{levelLabel(node.level)}</span>
        </>
      )}
      {full && (
        <span className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full bg-success text-background">
          <Icon path="M4 8.5 7 11.5 12 5" className="size-3.5 [stroke-width:2.6]" />
          <span className="sr-only">Изучено</span>
        </span>
      )}
      <span className="max-w-full break-words">{node.title}</span>
      {note && (
        <span className="line-clamp-2 max-w-full text-xs font-normal break-words text-muted">{note}</span>
      )}
      {children.length > 0 && (
        <span className="text-xs font-semibold text-muted">
          {done} из {total}
        </span>
      )}
    </button>
  );
}
