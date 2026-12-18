import { t } from "@/lib/i18n";
import { readFlag, readId, readJson, readLink, respond } from "@/lib/api";
import { moveNode, roadmapOwner } from "@/lib/roadmaps";
import { RuleError } from "@/lib/rules/error";
import { MAX_ROADMAP_NODES } from "@/lib/rules/roadmaps";

type Context = RouteContext<"/api/roadmaps/[id]/nodes/[node]/move">;

/** Переносит блок под другой. ids — порядок блоков на новом месте вместе с ним. */
export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const map = await readId(params);
    const node = await readId(params.then(({ node }) => ({ id: node })));
    const { parentId, onLeft, ids } = await readJson(request);
    if (!Array.isArray(ids) || ids.length > MAX_ROADMAP_NODES) {
      throw new RuleError(t("Неверный запрос"), 400);
    }
    await moveNode(owner, map, node, readLink(parentId) ?? null, readFlag(onLeft), ids);
    return { ok: true };
  });
}
