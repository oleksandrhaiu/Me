import { currentLocale, t } from "@/lib/i18n";
import { readJson, readNewId, readText, respond } from "@/lib/api";
import { readyMap } from "@/lib/ready";
import { loadReady } from "@/lib/roadmap-sh";
import { importRoadmap, readRoadmap, roadmapOwner } from "@/lib/roadmaps";
import { RuleError } from "@/lib/rules/error";
import { MAX_OUTLINE, parseOutline, parseReady, readRoadmapSlug } from "@/lib/rules/roadmap-import";

/** Новая карта наша готовая, с roadmap.sh или из текста со строками. */
export async function POST(request: Request) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const body = await readJson(request);
    const id = readNewId(body.id);
    if (!id) throw new RuleError(t("Неверный запрос"), 400);
    if (body.ready !== undefined) {
      const name = body.ready;
      if (name !== "frontend" && name !== "backend") throw new RuleError(t("Такой карты нет"), 404);
      const { title, emoji, slug, text } = readyMap(name, currentLocale());
      await importRoadmap(owner, id, { title, emoji }, parseReady(slug, text));
    } else if (body.source !== undefined) {
      const slug = readRoadmapSlug(readText(body.source, 200));
      if (!slug) throw new RuleError(t("Нужна ссылка на карту с roadmap.sh"), 422);
      const { title, nodes } = await loadReady(slug);
      await importRoadmap(owner, id, { title, emoji: null }, nodes);
    } else {
      const nodes = parseOutline(readText(body.outline, MAX_OUTLINE));
      await importRoadmap(owner, id, readRoadmap(body), nodes);
    }
    return { ok: true };
  });
}
