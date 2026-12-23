"use client";

import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { lastEmoji } from "@/lib/rules/emoji";
import { EMOJI_GROUPS } from "./emoji-list";

const SMILE = "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12M5.8 9.5a2.7 2.7 0 0 0 4.4 0M6 6.4v.2M10 6.4v.2";

const titles = (): Record<string, string> => ({
  health: t("Здоровье"),
  sport: t("Спорт"),
  food: t("Еда"),
  work: t("Учёба и работа"),
  home: t("Дом и дела"),
  hobby: t("Хобби"),
  mood: t("Настроение"),
});

/** Кнопка слева от названия: выбранный смайлик или значок, если его ещё нет. */
export function EmojiButton({
  value,
  open,
  onToggle,
}: {
  value: string | null;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={value ? t("Смайлик: {0}", value) : t("Выбрать смайлик")}
      title={t("Смайлик")}
      onClick={onToggle}
      className={`grid size-12 shrink-0 place-items-center rounded-control text-2xl leading-none transition-colors ${
        open ? "bg-primary/25" : "bg-foreground/6 hover:bg-foreground/12"
      }`}
    >
      {value ?? <Icon path={SMILE} className="size-5 text-muted" />}
    </button>
  );
}

/** Набор по темам и поле для любого другого: на телефоне в нём открывается своя клавиатура смайликов. */
export function EmojiPanel({
  value,
  onPick,
}: {
  value: string | null;
  onPick: (emoji: string | null) => void;
}) {
  const names = titles();
  return (
    <div className="flex flex-col gap-3 pt-3">
      <div className="flex items-center gap-2">
        <input
          aria-label={t("Свой смайлик")}
          placeholder={t("Впиши любой смайлик")}
          // Поле всегда пустое: набрали смайлик — он сразу встал на кнопку.
          value=""
          onChange={(event) => {
            const emoji = lastEmoji(event.target.value);
            if (emoji) onPick(emoji);
          }}
          autoComplete="off"
          className="field min-w-0 flex-1 py-2"
        />
        {value && (
          <button
            type="button"
            aria-label={t("Без смайлика")}
            title={t("Без смайлика")}
            onClick={() => onPick(null)}
            className="icon-btn"
          >
            <Icon path={ICONS.cross} className="size-3.5" />
          </button>
        )}
      </div>
      <div className="-mr-2 flex max-h-64 flex-col gap-3 overflow-y-auto overscroll-contain pr-2 [scrollbar-width:thin]">
        {EMOJI_GROUPS.map(({ key, items }) => (
          <section key={key} aria-label={names[key]}>
            <h3 className="pb-1 text-xs font-semibold text-muted">{names[key]}</h3>
            <div className="grid grid-cols-8 pointer-coarse:grid-cols-6">
              {items.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-label={item}
                  aria-pressed={item === value}
                  onClick={() => onPick(item)}
                  className={`grid h-10 place-items-center rounded-lg text-2xl leading-none transition-colors pointer-coarse:h-12 ${
                    item === value ? "bg-primary/25" : "hover:bg-foreground/10"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
