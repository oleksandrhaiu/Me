import { readInline, readLink, writeInline } from "./note";

/**
 * Адреса в обычном тексте: «google.com», «www.site.ua/page», «https://…». Без https узнаём только
 * известные зоны: иначе ссылкой стали бы «node.js», «и.о» и слова, слипшиеся с точкой.
 */
const ZONES =
  "com|org|net|edu|gov|info|biz|io|dev|app|ai|me|co|so|tv|fm|gg|ly|be|cc|link|page|blog|wiki|cloud|site|online|store|shop|tech|xyz|space|pro|club|news|world|team|design|academy|school|ua|ru|by|kz|eu|uk|us|ca|de|fr|pl|it|es|pt|nl|ch|at|cz|sk|lt|lv|ee|fi|se|dk|jp|kr|cn|in|au|br|tr|ge|укр|рф";
const HOST = `(?:[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]*[\\p{L}\\p{N}])?\\.)+(?:${ZONES})`;
const FOUND = new RegExp(
  `(^|[\\s(«"„“])((?:https?:\\/\\/|www\\.)[^\\s<>«»"“”]+|${HOST}(?::\\d{2,5})?(?:[/?#][^\\s<>«»"“”]*)?(?=$|[\\s.,;:!?)»"”]))`,
  "giu",
);

export interface FoundLink {
  from: number;
  to: number;
  href: string;
}

/** Знаки в конце предложения — не часть адреса. Скобка — часть, только если она парная. */
function trimEnd(link: string): string {
  let text = link;
  for (;;) {
    const last = text.at(-1) ?? "";
    const odd = last === ")" && text.split(")").length > text.split("(").length;
    if (!odd && !/[.,;:!?'’*_~]/.test(last)) return text;
    text = text.slice(0, -1);
  }
}

export function findLinks(text: string): FoundLink[] {
  return [...text.matchAll(FOUND)].flatMap((match) => {
    const link = trimEnd(match[2]);
    const href = readLink(link);
    const from = match.index + match[1].length;
    return href ? [{ from, to: from + link.length, href }] : [];
  });
}

/** Как показать длинный адрес в строке: «classroom.google.com/…». */
export function shortLink(text: string): string {
  const plain = text
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
  const slash = plain.search(/[/?#]/);
  return slash < 0 || plain.length <= 32 ? plain : `${plain.slice(0, slash)}/…`;
}

/**
 * Адреса в строке заметки становятся ссылками. at — где стоит курсор: берём только адрес, который
 * кончается прямо перед ним, а соседние не трогаем — вдруг ссылку с них сняли нарочно.
 */
export function linkify(line: string, at?: number): string {
  const runs = readInline(line);
  let start = 0;
  let changed = false;
  const linked = runs.flatMap((run) => {
    const from = start;
    start += run.text.length;
    if (run.href || run.styles.includes("code")) return [run];
    const links = findLinks(run.text).filter(({ to }) => at === undefined || from + to === at);
    if (links.length === 0) return [run];
    changed = true;
    let last = 0;
    const parts = links.flatMap((link) => {
      const before = { ...run, text: run.text.slice(last, link.from) };
      last = link.to;
      return [before, { ...run, text: run.text.slice(link.from, link.to), href: link.href }];
    });
    return [...parts, { ...run, text: run.text.slice(last) }].filter(({ text }) => text);
  });
  return changed ? writeInline(linked) : line;
}
