import { t } from "@/lib/i18n";
import { readFlag, readId, readJson, readLink, readNewId, respond } from "@/lib/api";
import { addNode, orderNodes, readNodeTitle, roadmapOwner } from "@/lib/roadmaps";
import { RuleError } from "@/lib/rules/error";
import { MAX_ROADMAP_NODES, readPlace } from "@/lib/rules/roadmaps";

type Context = RouteContext<"/api/roadmaps/[id]/nodes">;

export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const body = await readJson(request);
    await addNode(owner, await readId(params), {
      id: readNewId(body.id) ?? crypto.randomUUID(),
      title: readNodeTitle(body.title),
      parentId: readLink(body.parentId) ?? null,
      onLeft: readFlag(body.onLeft),
      place: readPlace(body.x, body.y),
    });
    return { ok: true };
  });
}

/** Новый порядок блоков одного уровня. */
export async function PATCH(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const { parentId, ids } = await readJson(request);
    if (!Array.isArray(ids) || ids.length > MAX_ROADMAP_NODES) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    await orderNodes(owner, await readId(params), readLink(parentId) ?? null, ids);
    return { ok: true };
  });
}
