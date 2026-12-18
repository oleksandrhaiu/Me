"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { flushSync } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { TaskAdd } from "./task-add";

/** Насколько клавиатура телефона закрыла низ экрана. */
function useKeyboard(active: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    const update = () => setHeight(Math.max(0, window.innerHeight - view.height - view.offsetTop));
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
    };
  }, [active]);
  return active ? height : 0;
}

/**
 * Добавление дела на телефоне: плашка внизу по центру, над меню. Нажатие поднимает поле над
 * клавиатурой. Поле живёт всё время, чтобы фокус ставился прямо в нажатии: иначе iPhone не
 * покажет клавиатуру.
 */
export function MobileAdd(props: ComponentProps<typeof TaskAdd>) {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboard(open);

  function show() {
    flushSync(() => setOpen(true));
    sheet.current?.querySelector("textarea")?.focus();
  }

  function hide() {
    (document.activeElement as HTMLElement | null)?.blur();
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && hide();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={hide}
            className="fixed inset-0 z-40 bg-black/55 md:hidden"
          />
        )}
      </AnimatePresence>
      <div
        ref={sheet}
        role="dialog"
        aria-label={t("Новое дело")}
        aria-hidden={!open}
        inert={!open}
        style={{ transform: open ? `translateY(-${keyboard}px)` : "translateY(calc(100% + 2rem))" }}
        className="fixed inset-x-0 bottom-0 z-40 rounded-t-card border-t border-white/8 bg-raised p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2xl shadow-black/60 transition-transform duration-240 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:hidden"
      >
        <TaskAdd {...props} />
      </div>
      {!open && (
        <button
          type="button"
          onClick={show}
          className="btn btn-primary fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-1/2 z-20 flex h-12 -translate-x-1/2 items-center gap-2 rounded-full pr-5 pl-4 shadow-xl shadow-black/45 md:hidden"
        >
          <Icon path={ICONS.plus} className="size-5 [stroke-width:2.2]" />
          {t("Добавить")}
        </button>
      )}
    </>
  );
}
