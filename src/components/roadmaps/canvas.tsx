"use client";

import "@xyflow/react/dist/base.css";
import {
  Background,
  ConnectionMode,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { Icon, ICONS } from "@/components/icon";
import { layoutRoadmap, NODE_SIZE, type Place } from "@/lib/rules/roadmap-layout";
import { nodeDepth, roadmapProgress, stageRows, type RoadmapItem } from "@/lib/rules/roadmaps";
import { LevelBadge, levelLabel } from "./level";

const SIDES = [
  ["top", Position.Top],
  ["right", Position.Right],
  ["bottom", Position.Bottom],
  ["left", Position.Left],
] as const;
type Side = (typeof SIDES)[number][0];

/** На экране помещается столько, чтобы названия ещё читались. */
const FIT = { padding: 0.12, minZoom: 0.55, maxZoom: 1 };

/** Ширина панели блока и место под кнопками холста. */
const PANEL = 448;
const TOOLS = 72;
const EDGE = 32;

type BlockNode = Node<
  {
    item: RoadmapItem;
    depth: number;
    done: number;
    total: number;
    nested: boolean;
    inTasks: boolean;
    onLeft: boolean;
  },
  "block"
>;

const AddInside = createContext<(parentId: string, onLeft: boolean) => void>(() => {});

const LOOK = [
  "rounded-2xl border-primary/70 bg-[#35275c] px-4 font-extrabold shadow-lg shadow-black/30 group-hover:bg-[#402f6e]",
  "rounded-xl border-white/12 bg-raised px-3.5 text-[0.9375rem] font-semibold group-hover:bg-[#352b44]",
  "rounded-lg border-white/8 bg-surface px-3 text-sm group-hover:bg-raised",
];

function Block({ data, selected }: NodeProps<BlockNode>) {
  const { item, depth, done, total, inTasks, onLeft } = data;
  const add = useContext(AddInside);
  const full = total > 0 && done === total;
  // Этап растёт в обе стороны, тема — наружу.
  const plus = depth === 1 && onLeft ? "-left-3.5" : "-right-3.5";
  return (
    <div className="group relative size-full">
      <div
        className={`relative flex size-full items-center justify-center gap-2 overflow-hidden border text-center leading-tight transition-colors ${LOOK[depth]} ${
          full ? "border-success/50! bg-[#1b3029]! text-success" : ""
        } ${selected ? "border-primary! ring-3 ring-primary/35" : ""}`}
      >
        {full && <Icon path={ICONS.check} className="size-4 shrink-0 [stroke-width:2.4]" />}
        <span className="line-clamp-2 min-w-0 break-words">{item.title}</span>
        {data.nested && !full && (
          <span
            aria-hidden
            style={{ transform: `scaleX(${done / total})` }}
            className="absolute inset-x-0 bottom-0 h-1 origin-left bg-success transition-transform duration-500"
          />
        )}
      </div>
      {!full && item.level && (
        <span title={levelLabel(item.level)} className="absolute -top-2 -left-2">
          <LevelBadge level={item.level} />
        </span>
      )}
      {!full && inTasks && (
        <span
          title="Есть в делах"
          className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-foreground text-background"
        >
          <Icon path={ICONS.list} className="size-3 [stroke-width:2.2]" />
        </span>
      )}
      {SIDES.map(([id, position]) => (
        <Handle
          key={id}
          id={id}
          type="source"
          position={position}
          className="size-px! min-h-0! min-w-0! border-0! bg-transparent! opacity-0 transition-opacity after:absolute after:-inset-1.5 after:rounded-full after:border-2 after:border-background after:bg-primary group-hover:opacity-100"
        />
      ))}
      {depth < NODE_SIZE.length - 1 && (
        <button
          type="button"
          aria-label={`Добавить внутрь: ${item.title}`}
          title={depth === 0 ? "Добавить тему" : "Добавить пункт"}
          onClick={(event) => {
            event.stopPropagation();
            add(item.id, onLeft);
          }}
          className={`nodrag absolute top-1/2 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-primary text-background shadow-lg shadow-black/40 transition-[opacity,scale] before:absolute before:-inset-2 hover:scale-110 ${plus} ${
            selected ? "" : "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-100"
          }`}
        >
          <Icon path={ICONS.plus} className="size-4 [stroke-width:2.4]" />
        </button>
      )}
    </div>
  );
}

const TYPES = { block: Block };

/** Стороны, которыми этапы смотрят друг на друга: обычно сверху вниз, а рядом стоящие — боками. */
function facing(from: Place, to: Place): [Side, Side] {
  const { width, height } = NODE_SIZE[0];
  if (Math.abs(to.y - from.y) < height * 1.5 && Math.abs(to.x - from.x) > width) {
    return to.x > from.x ? ["right", "left"] : ["left", "right"];
  }
  return to.y >= from.y ? ["bottom", "top"] : ["top", "bottom"];
}

interface CanvasProps {
  nodes: RoadmapItem[];
  selectedId: string | null;
  /** Блоки, которые уже взяты в дела. */
  taskNodes: Set<string>;
  onSelect: (id: string | null) => void;
  onAdd: (parentId: string | null, onLeft: boolean, place: Place | null) => void;
  onPlace: (id: string, place: Place) => void;
  /** Линию протянули от одного блока к другому: второй переезжает внутрь первого. */
  onConnect: (parentId: string, id: string) => void;
  onReset: () => void;
}

/** Карта-холст: двигать, приближать, таскать блоки и тянуть между ними линии. */
export function Canvas(props: CanvasProps) {
  return (
    <ReactFlowProvider>
      <Flow {...props} />
    </ReactFlowProvider>
  );
}

function Flow({
  nodes: items,
  selectedId,
  taskNodes,
  onSelect,
  onAdd,
  onPlace,
  onConnect,
  onReset,
}: CanvasProps) {
  const { fitView, zoomIn, zoomOut, screenToFlowPosition, setViewport, getViewport } =
    useReactFlow();
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ id: string; place: Place } | null>(null);
  const places = useMemo(() => layoutRoadmap(items), [items]);

  const { nodes, edges } = useMemo(() => {
    const depths = new Map(items.map(({ id }) => [id, nodeDepth(items, id) - 1]));
    const progress = new Map(items.map(({ id }) => [id, roadmapProgress(items, id)]));
    const centreX = (id: string) => NODE_SIZE[depths.get(id)!].width / 2;
    // Родитель должен идти раньше вложенного: так требует React Flow.
    const sorted = items.toSorted((a, b) => depths.get(a.id)! - depths.get(b.id)!);
    const list = sorted.map((item): BlockNode => {
      const depth = depths.get(item.id)!;
      const place = places.get(item.id)!;
      const size = NODE_SIZE[depth];
      return {
        id: item.id,
        type: "block",
        parentId: item.parentId ?? undefined,
        position: place,
        ...size,
        measured: size,
        ariaLabel: item.title,
        data: {
          item,
          depth,
          ...progress.get(item.id)!,
          nested: items.some(({ parentId }) => parentId === item.id),
          inTasks: taskNodes.has(item.id),
          onLeft: item.parentId !== null && place.x + size.width / 2 < centreX(item.parentId),
        },
      };
    });

    const line = (from: string, to: string, sides: [Side, Side], down: boolean): Edge => {
      const { done, total } = progress.get(down ? from : to)!;
      const full = done === total;
      return {
        id: `${from}-${to}`,
        source: from,
        target: to,
        sourceHandle: sides[0],
        targetHandle: sides[1],
        type: down ? "default" : "smoothstep",
        focusable: false,
        style: {
          stroke: full ? "var(--color-success)" : "var(--color-primary)",
          strokeOpacity: full ? 0.8 : down ? 0.85 : 0.45,
          strokeWidth: down ? 2.5 : 1.5,
          strokeDasharray: down ? undefined : "4 5",
        },
      };
    };
    const inner = items
      .filter(({ parentId }) => parentId !== null)
      .map(({ id, parentId }) => {
        const left = places.get(id)!.x + centreX(id) < centreX(parentId!);
        return line(parentId!, id, left ? ["left", "right"] : ["right", "left"], false);
      });
    const rows = stageRows(items.filter(({ parentId }) => parentId === null));
    const chain = rows.slice(1).flatMap((row, index) => {
      const above = rows[index];
      const both = above.length > 1 && row.length > 1;
      return above.flatMap((from, place) =>
        (both ? [row[place]] : row).map((to) =>
          line(from.id, to.id, facing(places.get(from.id)!, places.get(to.id)!), true),
        ),
      );
    });
    return { nodes: list, edges: [...chain, ...inner] };
  }, [items, places, taskNodes]);

  const shown = useMemo(
    () =>
      nodes.map((node) => {
        const moving = drag?.id === node.id;
        if (!moving && node.id !== selectedId) return node;
        return {
          ...node,
          selected: node.id === selectedId,
          position: moving ? drag.place : node.position,
        };
      }),
    [nodes, drag, selectedId],
  );

  /** Небольшую карту видно целиком, длинная открывается на этапе, до которого дошёл. */
  function start() {
    const stages = items.filter(({ parentId }) => parentId === null);
    const tops = stages.map(({ id }) => places.get(id)!.y);
    const height = box.current?.clientHeight ?? 0;
    const width = box.current?.clientWidth ?? 0;
    if ((Math.max(...tops) - Math.min(...tops)) * FIT.minZoom < height - 160) {
      return void fitView(FIT);
    }
    const next =
      stages.find(({ id }) => {
        const { done, total } = roadmapProgress(items, id);
        return done < total;
      }) ?? stages[0];
    const { x, y } = places.get(next.id)!;
    const zoom = width < 700 ? 0.6 : 0.9;
    void setViewport({
      x: width / 2 - (x + NODE_SIZE[0].width / 2) * zoom,
      y: height * 0.3 - y * zoom,
      zoom,
    });
  }

  // Выбранный блок не прячется за панелью и краем экрана: карта подъезжает сама.
  const reveal = useEffectEvent((id: string) => {
    let node = items.find((item) => item.id === id);
    if (!node || !box.current) return;
    const size = NODE_SIZE[nodeDepth(items, id) - 1];
    let [x, y] = [0, 0];
    for (; node; node = items.find((item) => item.id === node!.parentId)) {
      x += places.get(node.id)!.x;
      y += places.get(node.id)!.y;
    }
    const view = getViewport();
    const { clientWidth, clientHeight } = box.current;
    // На телефоне панель занимает низ экрана, на компьютере — правый край.
    const right = clientWidth - (clientWidth >= 700 ? PANEL : 0);
    const bottom = clientWidth >= 700 ? clientHeight - TOOLS : clientHeight * 0.35;
    const left = x * view.zoom + view.x;
    const top = y * view.zoom + view.y;
    const [width, height] = [size.width * view.zoom, size.height * view.zoom];
    // Сдвигаем ровно настолько, чтобы блок поместился.
    const shift = (from: number, length: number, end: number) =>
      Math.min(0, end - EDGE - from - length) || Math.max(0, EDGE - from);
    const [dx, dy] = [shift(left, width, right), shift(top, height, bottom)];
    if (!dx && !dy) return;
    void setViewport({ x: view.x + dx, y: view.y + dy, zoom: view.zoom }, { duration: 320 });
  });
  useEffect(() => {
    if (selectedId) reveal(selectedId);
  }, [selectedId]);

  return (
    <AddInside value={(parentId, onLeft) => onAdd(parentId, onLeft, null)}>
      <div ref={box} className="size-full">
        <ReactFlow
          nodes={shown}
          edges={edges}
          nodeTypes={TYPES}
          onInit={start}
          minZoom={0.15}
          maxZoom={1.75}
          connectionMode={ConnectionMode.Loose}
          // Два пальца двигают карту, щипок или ⌘ с колесом приближают — как в Figma.
          panOnScroll
          zoomOnDoubleClick={false}
          deleteKeyCode={null}
          selectionKeyCode={null}
          multiSelectionKeyCode={null}
          nodeDragThreshold={4}
          // Блок, который просто сдвинули, не открываем.
          selectNodesOnDrag={false}
          onlyRenderVisibleElements
          proOptions={{ hideAttribution: true }}
          onNodesChange={(changes) => {
            for (const change of changes) {
              if (change.type === "position" && change.position && change.dragging) {
                setDrag({ id: change.id, place: change.position });
              }
              if (change.type === "select" && change.selected) onSelect(change.id);
            }
          }}
          onNodeDragStop={(_event, node) => {
            if (!drag) return;
            setDrag(null);
            onPlace(node.id, { x: Math.round(node.position.x), y: Math.round(node.position.y) });
          }}
          onPaneClick={(event) => {
            if (event.detail < 2) return onSelect(null);
            const { x, y } = screenToFlowPosition({ x: event.clientX, y: event.clientY });
            onAdd(null, false, {
              x: Math.round(x - NODE_SIZE[0].width / 2),
              y: Math.round(y - NODE_SIZE[0].height / 2),
            });
          }}
          onConnect={({ source, target }) => {
            if (source !== target) onConnect(source, target);
          }}
          connectionLineStyle={{ stroke: "var(--color-primary)", strokeWidth: 2 }}
          className="bg-transparent!"
        >
          <Background gap={28} size={1.5} color="rgb(250 248 245 / 0.09)" bgColor="transparent" />
        </ReactFlow>
      </div>
      <div className="absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/8 bg-surface p-1.5 shadow-xl shadow-black/50 md:bottom-6">
        <button
          type="button"
          onClick={() => onAdd(null, false, null)}
          className="btn btn-primary flex items-center gap-1.5 rounded-full px-4"
        >
          <Icon path={ICONS.plus} className="size-4 [stroke-width:2.2]" />
          Этап
        </button>
        <Tool label="Отдалить" path="M3 8h10" onClick={() => void zoomOut({ duration: 160 })} />
        <Tool label="Приблизить" path={ICONS.plus} onClick={() => void zoomIn({ duration: 160 })} />
        <Tool
          label="Показать всё"
          path="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"
          onClick={() => void fitView({ ...FIT, minZoom: 0.15, duration: 320 })}
        />
        {items.some(({ x }) => x !== null) && (
          <Tool
            label="Разложить заново"
            path="M6 2.5h4v3H6zM2 10.5h4v3H2zM10 10.5h4v3h-4zM8 5.5V8M4 10.5V8h8v2.5"
            onClick={onReset}
          />
        )}
      </div>
    </AddInside>
  );
}

function Tool({ label, path, onClick }: { label: string; path: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-muted transition-colors hover:bg-white/8 hover:text-foreground"
    >
      <Icon path={path} className="size-4.5" />
    </button>
  );
}
