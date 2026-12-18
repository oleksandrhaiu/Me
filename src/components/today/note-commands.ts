import { t } from "@/lib/i18n";
import type { BlockType } from "@/lib/rules/note";

export interface Command {
  type: BlockType;
  mark: string;
  label: string;
  /** Как набрать то же самое без меню. */
  hint?: string;
  /** Что можно написать после «/», первым идёт короткое имя. */
  keys: string[];
  /** Редкое: видно только в поиске. */
  rare?: boolean;
}

const heading = (level: 1 | 2 | 3 | 4 | 5 | 6): Command => ({
  type: `h${level}`,
  mark: `H${level}`,
  get label() {
    return t("Заголовок {0}", level);
  },
  hint: "#".repeat(level),
  // «р1» — это «h1» в русской раскладке.
  keys: [`h${level}`, `р${level}`, `заголовок${level}`, `heading${level}`, `${level}`],
  rare: level > 3,
});

export const COMMANDS: Command[] = [
  {
    type: "text",
    mark: "Aa",
    get label() {
      return t("Текст");
    },
    keys: ["text", "текст"],
  },
  ...([1, 2, 3, 4, 5, 6] as const).map(heading),
  {
    type: "bullet",
    mark: "•",
    get label() {
      return t("Список");
    },
    hint: "-",
    keys: ["list", "список", "bullet", "перелік"],
  },
  {
    type: "number",
    mark: "1.",
    get label() {
      return t("Нумерованный");
    },
    hint: "1.",
    keys: ["num", "нумерованный", "нумерований"],
  },
  {
    type: "check",
    mark: "☑",
    get label() {
      return t("С галочками");
    },
    hint: "[]",
    keys: ["todo", "check", "галочки", "позначки"],
  },
  {
    type: "quote",
    mark: "❝",
    get label() {
      return t("Цитата");
    },
    hint: ">",
    keys: ["quote", "цитата"],
  },
  {
    type: "line",
    mark: "—",
    get label() {
      return t("Линия");
    },
    hint: "---",
    keys: ["line", "линия", "лінія", "hr"],
  },
  {
    type: "image",
    mark: "▣",
    get label() {
      return t("Картинка");
    },
    keys: ["image", "картинка", "фото", "зображення"],
  },
];

export function findCommands(query: string): Command[] {
  const text = query.toLowerCase();
  if (!text) return COMMANDS.filter(({ rare }) => !rare);
  return COMMANDS.filter(({ keys }) => keys.some((key) => key.startsWith(text)));
}

export interface Slash {
  /** Где в строке стоит «/» и где кончается запрос. */
  start: number;
  end: number;
  query: string;
}

/** Команда, которую сейчас пишут: «/» в начале строки или после пробела. */
export function slashAt(text: string, caret: number): Slash | null {
  const match = /(?:^|\s)\/([^\s/]{0,20})$/.exec(text.slice(0, caret));
  if (!match) return null;
  return { start: caret - match[1].length - 1, end: caret, query: match[1] };
}
