import { t } from "@/lib/i18n";
import { RuleError } from "./error";

const EMOJI = new RegExp("^\\p{RGI_Emoji}$", "v");

export const isEmoji = (text: string) => EMOJI.test(text);

/** Ровно один эмодзи или ничего. */
export function readEmoji(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || value.length > 16 || !isEmoji(value)) {
    throw new RuleError(t("Выбери один эмодзи"), 422);
  }
  return value;
}

/** Набор для быстрого выбора. Любой другой можно вставить в поле. */
export const EMOJI_SET = [
  "💼",
  "💻",
  "📈",
  "💰",
  "🧾",
  "📞",
  "📅",
  "🎯",
  "📚",
  "🎓",
  "🧠",
  "✍️",
  "🗣️",
  "🔬",
  "🎨",
  "🎸",
  "🏠",
  "🛒",
  "🧹",
  "🍳",
  "🪴",
  "🐶",
  "👶",
  "🚗",
  "🏃",
  "🏋️",
  "🧘",
  "🚴",
  "⚽",
  "🥗",
  "💧",
  "💊",
  "✈️",
  "🏕️",
  "🎁",
  "🎬",
  "🎮",
  "📷",
  "☕",
  "🎉",
  "❤️",
  "🔥",
  "⭐",
  "🌱",
  "🌙",
  "☀️",
  "💡",
  "📌",
];
