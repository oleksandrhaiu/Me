import { t } from "@/lib/i18n";
import { readId, readJson, readNewId, respond } from "@/lib/api";
import { pairStages, roadmapOwner, unpairStage } from "@/lib/roadmaps";
import { RuleError } from "@/lib/rules/error";

type Context = RouteContext<"/api/roadmaps/[id]/nodes/[node]/pair">;

const readIds = (params: Context["params"]) =>
  Promise.all([readId(params), readId(params.then(({ node }) => ({ id: node })))]);

/** Ставит этап рядом с другим. */
export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const [map, node] = await readIds(params);
    const other = readNewId((await readJson(request)).with);
    if (!other) throw new RuleError(t("Неверный запрос"), 400);
    await pairStages(owner, map, node, other);
    return { ok: true };
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const [map, node] = await readIds(params);
    await unpairStage(owner, map, node);
    return { ok: true };
  });
}
