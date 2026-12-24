"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFadeOut } from "@/components/ghost";
import { ColorPicker } from "@/components/color-picker";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import type { ListColor } from "@/lib/rules/list-color";
import { EMOJI_GROUPS } from "./emoji-list";
import { habitTint } from "./habit-look";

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

const GAP = 8;

/** Значок привычки слева от названия: смайлик на её цвете. Нажал — выбор того и другого. */
export function LookButton({
  ref,
  emoji,
  color,
  open,
  small = false,
  onToggle,
}: {
  ref: RefObject<HTMLButtonElement | null>;
  emoji: string | null;
  color: ListColor | null;
  open: boolean;
  /** В карточке, рядом с отметкой. */
  small?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-expanded={open}
      aria-label={emoji ? t("Смайлик: {0}", emoji) : t("Выбрать смайлик")}
      title={t("Смайлик и цвет")}
      onClick={onToggle}
      style={habitTint(color)}
      className={`relative grid shrink-0 place-items-center leading-none ${small ? "size-12 rounded-control text-2xl" : "size-16 rounded-card text-3xl"} transition ${
        color ? "bg-done/25 hover:bg-done/35" : "bg-foreground/6 hover:bg-foreground/12"
      } ${open ? "ring-2 ring-primary" : ""}`}
    >
      {emoji ? (
        <span className="emoji-mark">{emoji}</span>
      ) : (
        <Icon path={SMILE} className={`size-7 ${color ? "text-done" : "text-muted"}`} />
      )}
      {!small && (
        <span
          aria-hidden
          className="absolute -right-1 -bottom-1 grid size-6 place-items-center rounded-full bg-raised text-muted shadow-md shadow-shade/40 ring-1 ring-foreground/10"
        >
          <Icon path={ICONS.edit} className="size-3" />
        </span>
      )}
    </button>
  );
}

/**
 * Окошко выбора: сверху цвет, ниже смайлики по темам. Стоит в верхнем слое браузера (popover), поэтому не
 * обрезается ни окном, ни листом телефона, а всё под ним притушено. На телефоне — внизу, на месте клавиатуры.
 */
export function LookPicker({
  anchor,
  phone,
  emoji,
  color,
  onEmoji,
  onColor,
  onClose,
}: {
  anchor: RefObject<HTMLButtonElement | null>;
  phone: boolean;
  emoji: string | null;
  color: ListColor | null;
  onEmoji: (emoji: string | null) => void;
  onColor: (color: ListColor | null) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useFadeOut(ref);
  const list = useRef<HTMLDivElement>(null);
  const names = titles();
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const box = ref.current;
    const button = anchor.current;
    if (!box || !button) return;
    // Клавиатура телефона уступает место.
    (document.activeElement as HTMLElement | null)?.blur();
    box.showPopover?.();
    if (!phone) {
      const at = button.getBoundingClientRect();
      const fit = (start: number, size: number, screen: number) =>
        Math.max(GAP, Math.min(start, screen - size - GAP));
      box.style.left = `${fit(at.left, box.offsetWidth, innerWidth)}px`;
      box.style.top = `${fit(at.bottom + GAP, box.offsetHeight, innerHeight)}px`;
    }
    box.focus({ preventScroll: true });

    // Нажатие мимо закрывает только его, а не форму под ним.
    const onDown = (event: PointerEvent) => {
      if (box.contains(event.target as Node)) return;
      event.stopPropagation();
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, true), 400);
      close.current();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      close.current();
      button.focus({ preventScroll: true });
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [anchor, phone]);

  return (
    <div
      ref={ref}
      popover="manual"
      role="dialog"
      aria-label={t("Смайлик и цвет")}
      tabIndex={-1}
      // Палец крутит смайлики, а не тянет лист под ними.
      data-grip
      className={`pop-in fixed inset-auto m-0 flex-col overflow-hidden border border-foreground/12 bg-raised p-0 text-foreground shadow-2xl shadow-shade/70 outline-none backdrop:bg-shade/45 open:flex ${
        phone
          ? "inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] h-[min(26rem,60dvh)] w-auto rounded-card"
          : "h-[min(26rem,calc(100dvh-1rem))] w-84 rounded-2xl"
      }`}
    >
      <div className="border-b border-foreground/8 px-2 py-2.5">
        <ColorPicker value={color} onChange={onColor} />
      </div>
      <div
        ref={list}
        className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-2.5 py-3 [scrollbar-width:thin]"
      >
        {EMOJI_GROUPS.map(({ key, items }) => (
          <section key={key} data-group={key} aria-label={names[key]}>
            <h3 className="px-1 pb-1 text-xs font-semibold text-muted">{names[key]}</h3>
            <div className="grid grid-cols-8 pointer-coarse:grid-cols-7">
              {items.map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-label={item}
                  aria-pressed={item === emoji}
                  onClick={() => onEmoji(item)}
                  className={`grid h-10 place-items-center rounded-lg text-2xl leading-none transition-colors pointer-coarse:h-12 ${
                    item === emoji ? "bg-primary/25" : "hover:bg-foreground/10"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex items-center border-t border-foreground/8 px-1.5 py-1">
        {EMOJI_GROUPS.map(({ key, items }) => (
          <button
            key={key}
            type="button"
            aria-label={names[key]}
            title={names[key]}
            onClick={() => {
              const box = list.current;
              const group = box?.querySelector<HTMLElement>(`[data-group=${key}]`);
              if (box && group) box.scrollTo({ top: group.offsetTop - GAP, behavior: "smooth" });
            }}
            className="grid h-9 flex-1 place-items-center rounded-lg text-lg leading-none opacity-55 grayscale transition hover:bg-foreground/8 hover:opacity-100 hover:grayscale-0 pointer-coarse:h-11"
          >
            {items[0]}
          </button>
        ))}
        {emoji && (
          <button
            type="button"
            aria-label={t("Без смайлика")}
            title={t("Без смайлика")}
            onClick={() => onEmoji(null)}
            className="ml-1 grid h-9 w-10 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-foreground/8 hover:text-foreground pointer-coarse:h-11"
          >
            <Icon path={ICONS.trash} className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}
