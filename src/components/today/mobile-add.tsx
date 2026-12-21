"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { TaskAdd } from "./task-add";

/** Насколько клавиатура телефона закрыла низ экрана. */
export function useKeyboard(active: boolean) {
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
 * Добавление дела на телефоне, как в Todoist: в покое круглая кнопка «+» справа над меню.
 * Нажал — поле раскрывается во всю ширину над клавиатурой, с датой, приоритетом и очками.
 */
export function MobileAdd({
  hidden = false,
  ...props
}: ComponentProps<typeof TaskAdd> & { hidden?: boolean }) {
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
            data-overlay="always"
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-black/50 md:hidden"
          />
        )}
      </AnimatePresence>
      <div
        style={{ transform: `translateY(-${keyboard}px)` }}
        // Спрятанная остаётся в дереве: черновик в поле не теряется.
        className={`fixed z-40 transition-[left,right,bottom] duration-240 ease-[cubic-bezier(0.2,0.8,0.2,1)] md:hidden ${hidden && !open ? "hidden" : ""} ${
          open
            ? "inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))]"
            : "right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))]"
        }`}
      >
        <TaskAdd {...props} docked onOpenChange={onOpenChange} />
      </div>
    </>
  );
}
