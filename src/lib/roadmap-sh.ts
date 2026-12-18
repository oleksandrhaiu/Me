import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { fromRoadmapSh, type ImportedNode } from "@/lib/rules/roadmap-import";

const SITE = "https://roadmap.sh";
const WAIT_MS = 8000;
const DAY = 24 * 60 * 60;

/** Их содержимое разрешено брать только для себя, поэтому у нас оно не хранится и не показывается другим. */
async function load(path: string): Promise<unknown> {
  const answer = await fetch(`${SITE}${path}`, {
    signal: AbortSignal.timeout(WAIT_MS),
    next: { revalidate: DAY },
  }).catch(() => null);
  if (answer?.status === 404) throw new RuleError(t("Такой карты на roadmap.sh нет"), 404);
  if (!answer?.ok) throw new RuleError(t("roadmap.sh не отвечает, попробуй позже"), 502);
  return answer.json().catch(() => {
    throw new RuleError(t("Эту карту взять не получится"), 422);
  });
}

export async function loadReady(slug: string): Promise<{ title: string; nodes: ImportedNode[] }> {
  const map = (await load(`/${slug}.json`)) as { title?: { card?: string } | string };
  const title = typeof map.title === "string" ? map.title : map.title?.card;
  return { title: (title || slug).slice(0, 60), nodes: fromRoadmapSh(slug, map) };
}
