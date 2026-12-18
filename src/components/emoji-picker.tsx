"use client";

import { t } from "@/lib/i18n";
import { EMOJI_SET, isEmoji } from "@/lib/rules/emoji";

/** Сетка частых эмодзи. Любой другой можно вставить в поле под ней. */
export function EmojiPicker({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (emoji: string | null) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-label={t("Эмодзи")}
        className="grid max-h-44 grid-cols-8 gap-1 overflow-y-auto overscroll-contain rounded-control bg-background/50 p-2"
      >
        {EMOJI_SET.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-label={emoji}
            aria-pressed={emoji === value}
            onClick={() => onChange(emoji === value ? null : emoji)}
            className="grid aspect-square place-items-center rounded-lg text-xl transition hover:bg-white/10 active:scale-90 aria-pressed:bg-primary/40"
          >
            {emoji}
          </button>
        ))}
      </div>
      <input
        aria-label={t("Другой эмодзи")}
        placeholder={t("Или вставь свой")}
        defaultValue={value && !EMOJI_SET.includes(value) ? value : ""}
        autoComplete="off"
        onChange={(event) => {
          const text = event.target.value.trim();
          const valid = text === "" || isEmoji(text);
          event.target.setCustomValidity(valid ? "" : t("Нужен один эмодзи"));
          if (valid) onChange(text || null);
        }}
        className="field"
      />
    </div>
  );
}
