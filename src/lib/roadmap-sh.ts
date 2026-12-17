import "server-only";
import { RuleError } from "@/lib/rules/error";
import { fromRoadmapSh, type ImportedNode } from "@/lib/rules/roadmap-import";

const SITE = "https://roadmap.sh";
const WAIT_MS = 8000;
const DAY = 24 * 60 * 60;

export interface ReadyRoadmap {
  id: string;
  title: string;
}

/** Их содержимое разрешено брать только для себя, поэтому у нас оно не хранится и не показывается другим. */
async function load(path: string): Promise<unknown> {
  const answer = await fetch(`${SITE}${path}`, {
    signal: AbortSignal.timeout(WAIT_MS),
    next: { revalidate: DAY },
  }).catch(() => null);
  if (answer?.status === 404) throw new RuleError("Такой карты на roadmap.sh нет", 404);
  if (!answer?.ok) throw new RuleError("roadmap.sh не отвечает, попробуй позже", 502);
  return answer.json().catch(() => {
    throw new RuleError("Эту карту взять не получится", 422);
  });
}

export async function listReady(): Promise<ReadyRoadmap[]> {
  const pages = (await load("/pages.json")) as Record<string, string>[];
  return pages
    .filter(({ group, renderer }) => group === "Roadmaps" && renderer === "editor")
    .map(({ id, title }) => ({ id, title }))
    .toSorted((a, b) => a.title.localeCompare(b.title));
}

export async function loadReady(slug: string): Promise<{ title: string; nodes: ImportedNode[] }> {
  const map = (await load(`/${slug}.json`)) as { title?: { card?: string } | string };
  const title = typeof map.title === "string" ? map.title : map.title?.card;
  return { title: (title || slug).slice(0, 60), nodes: fromRoadmapSh(slug, map) };
}
