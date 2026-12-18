"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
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
 * Добавление дела на телефоне — поле внизу, над меню, как строка сообщения в iPhone. В покое это
 * капсула «Добавить задачу». Нажал — поле раскрывается во
 * всю ширину над клавиатурой, с датой, приоритетом и очками, как на компьютере.
 */
export function MobileAdd({
  onLists,
  ...props
}: ComponentProps<typeof TaskAdd> & { onLists: () => void }) {
  const [open, setOpen] = useState(false);
  const keyboard = useKeyboard(open);
  const onOpenChange = useCallback((next: boolean) => setOpen(next), []);

  // Нажатие мимо убирает клавиатуру. Пустое поле само свернётся, а начатое останется открытым.
  const close = () => (document.activeElement as HTMLElement | null)?.blur();

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onPointerDown={close}
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-black/50 md:hidden"
          />
        )}
      </AnimatePresence>
      <div
        style={{ transform: `translateY(-${keyboard}px)` }}
        className={`fixed z-40 transition-[left,right,bottom] duration-240 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:hidden ${
          open
            ? "inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))]"
            : "right-[4.25rem] bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3"
        }`}
      >
        <TaskAdd {...props} docked onOpenChange={onOpenChange} />
      </div>
      {/* Списки — справа от поля, под большой палец. */}
      {!open && (
        <button
          type="button"
          aria-label={t("Списки дел")}
          onClick={onLists}
          className="fixed right-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 grid size-[3.25rem] place-items-center rounded-full bg-raised/85 text-muted shadow-lg shadow-black/30 ring-1 ring-white/8 backdrop-blur-xl transition-transform active:scale-95 md:hidden"
        >
          <Icon path={ICONS.menu} className="size-5.5" />
        </button>
      )}
    </>
  );
}
