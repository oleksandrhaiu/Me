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
  label: `Заголовок ${level}`,
  hint: "#".repeat(level),
  // «р1» — это «h1» в русской раскладке.
  keys: [`h${level}`, `р${level}`, `заголовок${level}`, `heading${level}`, `${level}`],
  rare: level > 3,
});

export const COMMANDS: Command[] = [
  { type: "text", mark: "Aa", label: "Текст", keys: ["text", "текст"] },
  ...([1, 2, 3, 4, 5, 6] as const).map(heading),
  { type: "bullet", mark: "•", label: "Список", hint: "-", keys: ["list", "список", "bullet"] },
  { type: "number", mark: "1.", label: "Нумерованный", hint: "1.", keys: ["num", "нумерованный"] },
  {
    type: "check",
    mark: "☑",
    label: "С галочками",
    hint: "[]",
    keys: ["todo", "check", "галочки"],
  },
  { type: "quote", mark: "❝", label: "Цитата", hint: ">", keys: ["quote", "цитата"] },
  { type: "line", mark: "—", label: "Линия", hint: "---", keys: ["line", "линия", "hr"] },
  { type: "image", mark: "▣", label: "Картинка", keys: ["image", "картинка", "фото"] },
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
