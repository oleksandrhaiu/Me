import { t } from "@/lib/i18n";
import "server-only";
import { readFlag, readText, requireUserId } from "@/lib/api";
import { readEmoji } from "@/lib/rules/emoji";
import { RuleError } from "@/lib/rules/error";
import {
  assertCanAddNode,
  assertCanMarkNode,
  assertCanPair,
  assertNodeOrder,
  canMoveNode,
  MAX_ROADMAP_NODES,
  MAX_ROADMAPS,
  readLevel,
  readPlace,
  roadmapProgress,
  type Roadmap,
  type RoadmapCard,
  type RoadmapLevel,
} from "@/lib/rules/roadmaps";
import type { ImportedNode, SourceUpdate } from "@/lib/rules/roadmap-import";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";
import { growList } from "./roadmap-tasks";

export interface Owner {
  db: ReturnType<typeof createAdminClient>;
  userId: string;
}

export interface NodePatch {
  title?: string;
  note?: string | null;
  done?: boolean;
  level?: RoadmapLevel | null;
  onLeft?: boolean;
  place?: { x: number; y: number };
}

/** Картам не нужен день, поэтому контекст дня здесь не загружается. */
export async function roadmapOwner(): Promise<Owner> {
  return { userId: await requireUserId(), db: createAdminClient() };
}

function readTitle(value: unknown, maxLength: number): string {
  const title = readText(value, maxLength);
  if (!title) throw new RuleError(t("Напиши название"), 422);
  return title;
}

export const readNodeTitle = (value: unknown) => readTitle(value, 80);

export function readRoadmap(body: Record<string, unknown>) {
  return { title: readTitle(body.title, 60), emoji: readEmoji(body.emoji) };
}

export function readNodePatch({
  title,
  note,
  done,
  level,
  onLeft,
  x,
  y,
}: Record<string, unknown>): NodePatch {
  return {
    title: title === undefined ? undefined : readNodeTitle(title),
    note: note === undefined ? undefined : readText(note, 2000) || null,
    done: done === undefined ? undefined : readFlag(done),
    onLeft: onLeft === undefined ? undefined : readFlag(onLeft),
    level: level === undefined ? undefined : readLevel(level),
    place: readPlace(x, y) ?? undefined,
  };
}

export async function listRoadmaps({ db, userId }: Owner): Promise<RoadmapCard[]> {
  const maps =
    unwrap(
      await db
        .from("roadmaps")
        .select("id, title, emoji, roadmap_nodes(id, parent_id, done_at, title)")
        .eq("user_id", userId)
        .order("created_at")
        .order("position", { referencedTable: "roadmap_nodes" }),
    ) ?? [];
  return maps.map(({ roadmap_nodes, ...map }) => {
    const nodes = roadmap_nodes.map((node) => ({
      id: node.id,
      parentId: node.parent_id,
      done: node.done_at !== null,
      title: node.title,
    }));
    return {
      ...map,
      ...roadmapProgress(nodes),
      stages: nodes
        .filter(({ parentId }) => parentId === null)
        .map(({ id, title }) => {
          const { done, total } = roadmapProgress(nodes, id);
          return { title, part: done / total };
        }),
    };
  });
}

export async function getRoadmap({ db, userId }: Owner, id: string): Promise<Roadmap> {
  const [map, nodes] = await Promise.all([
    db.from("roadmaps").select().match({ id, user_id: userId }).maybeSingle(),
    db
      .from("roadmap_nodes")
      .select()
      .match({ roadmap_id: id, user_id: userId })
      .order("position")
      .order("created_at"),
  ]);
  const found = unwrap(map);
  if (!found) throw new RuleError(t("Карта не найдена"), 404);
  return {
    id: found.id,
    title: found.title,
    emoji: found.emoji,
    listId: found.list_id ?? null,
    nodes: (unwrap(nodes) ?? []).map((node) => ({
      id: node.id,
      parentId: node.parent_id,
      title: node.title,
      note: node.note,
      level: (node.level ?? null) as RoadmapLevel | null,
      pairId: node.pair_id ?? null,
      onLeft: node.on_left ?? false,
      x: node.x ?? null,
      y: node.y ?? null,
      done: node.done_at !== null,
    })),
  };
}

export async function addRoadmap(
  { db, userId }: Owner,
  id: string | undefined,
  map: ReturnType<typeof readRoadmap>,
) {
  const { count, error } = await db
    .from("roadmaps")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) >= MAX_ROADMAPS) throw new RuleError(t("Не больше {0} карт", MAX_ROADMAPS));
  unwrap(await db.from("roadmaps").insert({ id, user_id: userId, ...map }));
}

export async function updateRoadmap(
  { db, userId }: Owner,
  id: string,
  map: ReturnType<typeof readRoadmap>,
) {
  unwrap(await db.from("roadmaps").update(map).match({ id, user_id: userId }));
}

/** Вместе с картой база удаляет все её блоки. */
export async function deleteRoadmap({ db, userId }: Owner, id: string) {
  unwrap(await db.from("roadmaps").delete().match({ id, user_id: userId }));
}

export async function addNode(
  owner: Owner,
  roadmapId: string,
  node: {
    id: string;
    title: string;
    parentId: string | null;
    onLeft: boolean;
    place: { x: number; y: number } | null;
  },
) {
  const map = await getRoadmap(owner, roadmapId);
  assertCanAddNode(map.nodes, node.parentId);
  const last = unwrap(
    await owner.db
      .from("roadmap_nodes")
      .select("position")
      .match({ roadmap_id: roadmapId, user_id: owner.userId })
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  unwrap(
    await owner.db.from("roadmap_nodes").insert({
      id: node.id,
      user_id: owner.userId,
      roadmap_id: roadmapId,
      parent_id: node.parentId,
      title: node.title,
      // Справа — по умолчанию.
      on_left: node.onLeft || undefined,
      position: (last?.position ?? 0) + 1,
      ...node.place,
    }),
  );
  if (map.listId) await growList(owner, map.listId, node);
}

export async function updateNode(
  owner: Owner,
  roadmapId: string,
  id: string,
  { title, note, done, level, onLeft, place }: NodePatch,
) {
  if (done !== undefined) assertCanMarkNode((await getRoadmap(owner, roadmapId)).nodes, id);
  unwrap(
    await owner.db
      .from("roadmap_nodes")
      .update({
        title,
        note,
        level,
        on_left: onLeft,
        ...place,
        done_at: done === undefined ? undefined : done ? new Date().toISOString() : null,
      })
      .match({ id, roadmap_id: roadmapId, user_id: owner.userId }),
  );
  if (title !== undefined) {
    // Дело из карты переименуется следом. Сбой здесь карту не портит, поэтому его не ждём.
    await owner.db
      .from("focus_tasks")
      .update({ title })
      .match({ node_id: id, user_id: owner.userId, status: "open" });
  }
}

/** Вложенные блоки база удаляет сама. */
export async function deleteNode({ db, userId }: Owner, roadmapId: string, id: string) {
  unwrap(
    await db.from("roadmap_nodes").delete().match({ id, roadmap_id: roadmapId, user_id: userId }),
  );
}

export async function orderNodes(
  owner: Owner,
  roadmapId: string,
  parentId: string | null,
  ids: string[],
) {
  assertNodeOrder((await getRoadmap(owner, roadmapId)).nodes, parentId, ids);
  unwrap(await owner.db.rpc("order_roadmap_nodes", { p_user_id: owner.userId, p_ids: ids }));
}

export async function pairStages(owner: Owner, roadmapId: string, id: string, otherId: string) {
  assertCanPair((await getRoadmap(owner, roadmapId)).nodes, id, otherId);
  unwrap(
    await owner.db
      .from("roadmap_nodes")
      .update({ pair_id: crypto.randomUUID() })
      .match({ roadmap_id: roadmapId, user_id: owner.userId })
      .in("id", [id, otherId]),
  );
}

export async function unpairStage(owner: Owner, roadmapId: string, id: string) {
  const { nodes } = await getRoadmap(owner, roadmapId);
  const pairId = nodes.find((node) => node.id === id)?.pairId;
  if (!pairId) return;
  unwrap(
    await owner.db
      .from("roadmap_nodes")
      .update({ pair_id: null })
      .match({ roadmap_id: roadmapId, user_id: owner.userId, pair_id: pairId }),
  );
}

export async function moveNode(
  owner: Owner,
  roadmapId: string,
  id: string,
  parentId: string | null,
  onLeft: boolean,
  ids: string[],
) {
  const { nodes } = await getRoadmap(owner, roadmapId);
  if (!canMoveNode(nodes, id, parentId)) throw new RuleError(t("Сюда блок не перенести"));
  const moved = nodes.map((node) => (node.id === id ? { ...node, parentId } : node));
  assertNodeOrder(moved, parentId, ids);
  unwrap(
    await owner.db
      .from("roadmap_nodes")
      .update({
        parent_id: parentId,
        on_left: onLeft,
        pair_id: null,
        // Место считалось от прежнего родителя. Пусто и так — не трогаем.
        ...(nodes.find((node) => node.id === id)?.x != null && { x: null, y: null }),
      })
      .match({ id, roadmap_id: roadmapId, user_id: owner.userId }),
  );
  unwrap(await owner.db.rpc("order_roadmap_nodes", { p_user_id: owner.userId, p_ids: ids }));
}

/** Готовая карта целиком. Если блоки не записались, пустая карта не остаётся. */
export async function importRoadmap(
  owner: Owner,
  id: string,
  map: ReturnType<typeof readRoadmap>,
  nodes: ImportedNode[],
) {
  await addRoadmap(owner, id, map);
  const ids = nodes.map(() => crypto.randomUUID());
  const { error } = await owner.db.from("roadmap_nodes").insert(
    nodes.map((node, index) => ({
      id: ids[index],
      user_id: owner.userId,
      roadmap_id: id,
      parent_id: node.parent === null ? null : ids[node.parent],
      title: node.title,
      note: node.note,
      level: node.level,
      on_left: node.onLeft,
      done_at: node.done ? new Date().toISOString() : null,
      position: index + 1,
    })),
  );
  if (!error) return;
  await deleteRoadmap(owner, id);
  throw error;
}

/** Блоки снова стоят там, где их ставит раскладка. */
export async function clearPlaces({ db, userId }: Owner, roadmapId: string) {
  unwrap(
    await db
      .from("roadmap_nodes")
      .update({ x: null, y: null })
      .match({ roadmap_id: roadmapId, user_id: userId }),
  );
}

/** Добавляет выбранное с roadmap.sh. Новый этап темы создаётся вместе с ней. */
export async function addUpdates(
  owner: Owner,
  roadmapId: string,
  updates: SourceUpdate[],
  keys: string[],
) {
  const { nodes } = await getRoadmap(owner, roadmapId);
  const chosen = new Set(keys);
  for (const { key, parentKey } of updates) if (chosen.has(key) && parentKey) chosen.add(parentKey);
  const rows = updates.filter(({ key }) => chosen.has(key));
  if (rows.length === 0) throw new RuleError(t("Выбери, что добавить"));
  if (nodes.length + rows.length > MAX_ROADMAP_NODES) {
    throw new RuleError(t("В карте не больше {0} блоков", MAX_ROADMAP_NODES));
  }
  const last = unwrap(
    await owner.db
      .from("roadmap_nodes")
      .select("position")
      .match({ roadmap_id: roadmapId, user_id: owner.userId })
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle(),
  );
  const ids = new Map(rows.map(({ key }) => [key, crypto.randomUUID()]));
  unwrap(
    await owner.db.from("roadmap_nodes").insert(
      rows.map((row, index) => ({
        id: ids.get(row.key),
        user_id: owner.userId,
        roadmap_id: roadmapId,
        parent_id: row.parentId ?? (row.parentKey ? ids.get(row.parentKey) : null),
        title: row.title,
        note: row.note,
        level: row.level,
        on_left: row.onLeft,
        position: (last?.position ?? 0) + 1 + index,
      })),
    ),
  );
}
