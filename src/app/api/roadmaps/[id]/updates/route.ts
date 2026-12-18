import { t } from "@/lib/i18n";
import { readId, readJson, respond } from "@/lib/api";
import { loadReady } from "@/lib/roadmap-sh";
import { addUpdates, getRoadmap, roadmapOwner, type Owner } from "@/lib/roadmaps";
import { RuleError } from "@/lib/rules/error";
import { findUpdates, sourceSlug } from "@/lib/rules/roadmap-import";
import { MAX_ROADMAP_NODES } from "@/lib/rules/roadmaps";

type Context = RouteContext<"/api/roadmaps/[id]/updates">;

async function load(owner: Owner, id: string) {
  const { nodes } = await getRoadmap(owner, id);
  const slug = sourceSlug(nodes);
  return slug ? findUpdates(nodes, (await loadReady(slug)).nodes) : [];
}

/** Чего в карте нет, а на roadmap.sh есть. */
export async function GET(_request: Request, { params }: Context) {
  return respond(async () =>
    (await load(await roadmapOwner(), await readId(params))).map(({ key, title, place }) => ({
      key,
      title,
      place,
    })),
  );
}

export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const id = await readId(params);
    const { keys } = await readJson(request);
    const valid =
      Array.isArray(keys) &&
      keys.length <= MAX_ROADMAP_NODES &&
      keys.every((key) => typeof key === "string");
    if (!valid) throw new RuleError(t("Неверный запрос"), 400);
    await addUpdates(owner, id, await load(owner, id), keys);
    return { ok: true };
  });
}
