import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { branchOf, type RoadmapItem } from "@/lib/rules/roadmaps";
import { unwrap, type TodayContext } from "@/lib/today/context";
import { addList } from "@/lib/today/lists";
import { getRoadmap, type Owner } from "./roadmaps";

/** Дела, которые уже взяты из этих блоков. Перенесённые копии не считаются. */
async function linkedTasks({ db, userId }: Owner, nodeIds: string[]) {
  return (
    unwrap(
      await db
        .from("focus_tasks")
        .select("id, node_id, parent_id, status, day_date")
        .eq("user_id", userId)
        .in("node_id", nodeIds)
        .neq("status", "carried"),
    ) ?? []
  );
}

type Linked = Awaited<ReturnType<typeof linkedTasks>>;

const isLearned = (nodes: RoadmapItem[], id: string) => {
  const branch = branchOf(nodes, id);
  const leaves = branch.filter((node) => !nodes.some(({ parentId }) => parentId === node.id));
  return leaves.every(({ done }) => done);
};

/**
 * Дело из блока, а вложенные блоки — его подзадачи. Изученное и уже взятое пропускаем.
 * Возвращает строки для базы: все дела пишутся одним запросом.
 */
function plan(
  nodes: RoadmapItem[],
  node: RoadmapItem,
  linked: Linked,
  place: { user_id: string; list_id: string | null; day_date: string | null },
) {
  const taken = new Set(linked.map((task) => task.node_id));
  const own = linked.find(
    (task) => task.node_id === node.id && task.status === "open" && task.parent_id === null,
  );
  const id = own?.id ?? crypto.randomUUID();
  const base = { ...place, day_date: own ? own.day_date : place.day_date, priority: 0 };
  return [
    ...(taken.has(node.id)
      ? []
      : [
          {
            ...base,
            id,
            title: node.title,
            difficulty: "medium",
            node_id: node.id,
            parent_id: null as string | null,
          },
        ]),
    // Главное дело уже закрыли: подзадачи повесить не на что.
    ...(taken.has(node.id) && !own
      ? []
      : nodes
          .filter((item) => item.parentId === node.id)
          .filter((item) => !taken.has(item.id) && !isLearned(nodes, item.id))
          .map((item) => ({
            ...base,
            id: crypto.randomUUID(),
            title: item.title,
            difficulty: "easy",
            node_id: item.id,
            parent_id: id as string | null,
          }))),
  ];
}

/** Берёт блок в дела вместе с тем, что внутри. */
export async function addNodeTask(
  context: TodayContext,
  roadmapId: string,
  nodeId: string,
  day: string | null,
) {
  const { nodes, listId } = await getRoadmap(context, roadmapId);
  const node = nodes.find(({ id }) => id === nodeId);
  if (!node) throw new RuleError(t("Блок не найден"), 404);
  if (isLearned(nodes, nodeId)) throw new RuleError(t("Это уже изучено"));
  const linked = await linkedTasks(
    context,
    branchOf(nodes, nodeId).map(({ id }) => id),
  );
  if (linked.some((task) => task.node_id === nodeId && task.status === "open")) {
    throw new RuleError(t("Уже в делах"));
  }
  // Закрытое раньше дело взять заново можно: значит, блок решили повторить.
  const tasks = plan(
    nodes,
    node,
    linked.filter((task) => task.node_id !== nodeId),
    { user_id: context.userId, list_id: listId, day_date: day },
  );
  unwrap(await context.db.from("focus_tasks").insert(tasks));
}

/** Вкладка в делах из карты: этап — дело, темы — подзадачи. Повторный вызов добавит недостающее. */
export async function fillList(context: TodayContext, roadmapId: string) {
  const map = await getRoadmap(context, roadmapId);
  if (map.nodes.length === 0) throw new RuleError(t("Сначала добавь этап"));
  let { listId } = map;
  if (!listId) {
    listId = crypto.randomUUID();
    await addList(context, listId, { title: map.title, emoji: map.emoji, folder_id: null });
    unwrap(
      await context.db
        .from("roadmaps")
        .update({ list_id: listId })
        .match({ id: roadmapId, user_id: context.userId }),
    );
  }
  const stages = map.nodes.filter(({ parentId }) => parentId === null);
  const taken = stages.concat(
    map.nodes.filter(({ parentId }) => stages.some(({ id }) => id === parentId)),
  );
  const linked = await linkedTasks(
    context,
    taken.map(({ id }) => id),
  );
  // База ставит всем одно время, поэтому порядок карты задаём сами.
  const start = context.now.getTime();
  const tasks = stages
    .filter(({ id }) => !isLearned(map.nodes, id))
    .flatMap((stage) =>
      plan(map.nodes, stage, linked, {
        user_id: context.userId,
        list_id: listId,
        day_date: null,
      }),
    )
    .map((task, index) => ({ ...task, created_at: new Date(start + index).toISOString() }));
  if (tasks.length > 0) unwrap(await context.db.from("focus_tasks").insert(tasks));
}

/** Новый этап или тема сами появляются во вкладке карты. */
export async function growList(
  owner: Owner,
  listId: string,
  node: { id: string; title: string; parentId: string | null },
) {
  const main = node.parentId
    ? (await linkedTasks(owner, [node.parentId])).find(
        (task) => task.status === "open" && task.parent_id === null,
      )
    : null;
  if (node.parentId && !main) return;
  unwrap(
    await owner.db.from("focus_tasks").insert({
      user_id: owner.userId,
      title: node.title,
      difficulty: main ? "easy" : "medium",
      priority: 0,
      list_id: listId,
      node_id: node.id,
      parent_id: main?.id ?? null,
      day_date: main?.day_date ?? null,
    }),
  );
}

/** Сделал дело — блок на карте изучен. Вернул дело — снимаем отметку с самого блока. */
export async function markNode({ db, userId, now }: TodayContext, nodeId: string, done: boolean) {
  const found = unwrap(
    await db
      .from("roadmap_nodes")
      .select("roadmap_id")
      .match({ id: nodeId, user_id: userId })
      .maybeSingle(),
  );
  if (!found) return;
  const { nodes } = await getRoadmap({ db, userId }, found.roadmap_id);
  const branch = branchOf(nodes, nodeId);
  if (!done && branch.length > 1) return;
  const leaves = branch.filter(
    (node) => node.done !== done && !nodes.some(({ parentId }) => parentId === node.id),
  );
  if (leaves.length === 0) return;
  unwrap(
    await db
      .from("roadmap_nodes")
      .update({ done_at: done ? now.toISOString() : null })
      .eq("user_id", userId)
      .in(
        "id",
        leaves.map(({ id }) => id),
      ),
  );
}
