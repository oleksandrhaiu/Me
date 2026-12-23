"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { setSheet } from "@/components/shell/browse";
import { useQuietFocus } from "@/components/use-quiet-focus";
import { useSheetDrag } from "@/components/use-sheet-drag";
import { t } from "@/lib/i18n";
import { TaskAdd } from "./task-add";

/**
 * Насколько клавиатура телефона закрыла низ экрана. Пока лист открыт, страница под ним стоит на месте:
 * иначе Safari прокручивает её вслед за курсором. Если он всё же сдвинул видимую часть экрана, сдвиг
 * лежит в --pan, и лист учитывает его сразу, без пружины (margin в разметке листа).
 */
export function useKeyboard(active: boolean) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    const root = document.documentElement;
    // Низ экрана меряем меткой, прижатой к нему так же, как лист: innerHeight в Safari может
    // уменьшиться вместе с видимой частью, и лист остался бы под клавиатурой.
    const floor = document.createElement("div");
    floor.style.cssText = "position:fixed;bottom:0;left:0;visibility:hidden;pointer-events:none";
    document.body.append(floor);
    const update = () => {
      setHeight(Math.max(0, Math.round(floor.getBoundingClientRect().bottom - view.height)));
      root.style.setProperty("--pan", `${Math.round(view.offsetTop)}px`);
    };
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
      root.style.removeProperty("--pan");
      floor.remove();
    };
  }, [active]);
  useLayoutEffect(() => {
    if (!active) return;
    const { style } = document.body;
    const top = window.scrollY;
    Object.assign(style, {
      position: "fixed",
      top: `${-top}px`,
      left: "0",
      right: "0",
    });
    return () => {
      Object.assign(style, { position: "", top: "", left: "", right: "" });
      window.scrollTo(0, top);
    };
  }, [active]);
  return active ? height : 0;
}

/** Лист нового дела или привычки: вырастает из угла, где была «+», и едет вместе с клавиатурой. */
const SHEET_SPRING = {
  type: "spring",
  stiffness: 420,
  damping: 38,
  mass: 0.9,
} as const;
export const sheetPose = (open: boolean, keyboard: number) =>
  open
    ? {
        opacity: 1,
        scale: 1,
        y: -keyboard,
        transition: { ...SHEET_SPRING, opacity: { duration: 0.14 } },
      }
    : {
        opacity: 0,
        scale: 0.94,
        y: 36,
        transition: { duration: 0.18, ease: [0.4, 0, 1, 1] as const },
      };

/** Круглая «+» справа над меню. Лист открыт — она уходит, поворачиваясь, и возвращается с ним же. */
export function AddButton({
  label,
  shown,
  onClick,
}: {
  label: string;
  shown: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      inert={!shown}
      onClick={onClick}
      initial={false}
      animate={shown ? { opacity: 1, scale: 1, rotate: 0 } : { opacity: 0, scale: 0.5, rotate: 90 }}
      whileTap={{ scale: 0.92 }}
      transition={{ ...SHEET_SPRING, opacity: { duration: 0.12 } }}
      className="fixed right-4 z-40 grid size-14 place-items-center rounded-full bg-primary text-background shadow-lg shadow-shade/40 md:hidden bottom-[calc(5.25rem+var(--strip,0px)+env(safe-area-inset-bottom))]"
    >
      <Icon path={ICONS.plus} className="size-6 [stroke-width:2.2]" />
    </motion.button>
  );
}

/**
 * Списки и «+» одной капсулой справа над меню: занимают один угол и не спорят друг с другом. Половины
 * широкие, по 56 px, чтобы палец не попадал в соседнюю. Лист открыт — капсула уходит целиком.
 */
function TaskCapsule({ shown, onAdd }: { shown: boolean; onAdd: () => void }) {
  return (
    <motion.div
      inert={!shown}
      initial={false}
      animate={shown ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
      transition={{ ...SHEET_SPRING, opacity: { duration: 0.12 } }}
      className="fixed right-4 bottom-[calc(5.25rem+var(--strip,0px)+env(safe-area-inset-bottom))] z-40 flex origin-right items-center rounded-full border border-foreground/10 bg-raised p-1 shadow-lg shadow-shade/40 md:hidden"
    >
      <motion.button
        type="button"
        aria-label={t("Списки задач")}
        aria-haspopup="dialog"
        onClick={() => setSheet("lists")}
        whileTap={{ scale: 0.88 }}
        className="grid h-13 w-14 place-items-center rounded-full text-foreground"
      >
        <Icon path={ICONS.menu} className="size-5.5 [stroke-width:1.8]" />
      </motion.button>
      <motion.button
        type="button"
        aria-label={t("Новая задача")}
        onClick={onAdd}
        whileTap={{ scale: 0.92 }}
        className="grid h-13 w-14 place-items-center rounded-full bg-primary text-background"
      >
        <Icon path={ICONS.plus} className="size-6 [stroke-width:2.2]" />
      </motion.button>
    </motion.div>
  );
}

/**
 * Добавление дела на телефоне, как в Todoist: в покое «+» в капсуле справа над меню.
 * Нажал — над клавиатурой встаёт готовая форма: размер и скругление у неё не меняются,
 * двигаются только место, масштаб и прозрачность.
 */
export function MobileAdd({
  hidden = false,
  ...props
}: ComponentProps<typeof TaskAdd> & { hidden?: boolean }) {
  const [open, setOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboard(open);
  const onOpenChange = useCallback((next: boolean) => setOpen(next), []);

  // Курсор ставим в том же нажатии: иначе iPhone не откроет клавиатуру.
  function show() {
    flushSync(() => setOpen(true));
    sheet.current?.querySelector("textarea")?.focus({ preventScroll: true });
  }
  // Нажатие мимо убирает клавиатуру. Пустое поле само свернётся, а начатое останется открытым.
  const close = () => (document.activeElement as HTMLElement | null)?.blur();
  useQuietFocus(sheet);
  // Смахнули вниз — лист уходит и с начатым текстом: черновик ждёт в поле.
  useSheetDrag(sheet, () => {
    close();
    setOpen(false);
    // Лист остаётся в дереве: когда погаснет, возвращаем его на место.
    setTimeout(() => sheet.current && (sheet.current.style.translate = ""), 220);
  });

  // Вне экрана раздела: его сдвигает свайп между разделами, а «+» стоит на месте.
  return createPortal(
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onPointerDown={close}
            data-overlay="always"
            className="fixed inset-x-0 top-0 -bottom-[50vh] z-30 bg-shade/50 md:hidden"
          />
        )}
      </AnimatePresence>
      <TaskCapsule shown={!open && !hidden} onAdd={show} />
      {/* Закрытая остаётся в дереве: черновик в поле не теряется. */}
      <motion.div
        ref={sheet}
        inert={!open}
        initial={false}
        animate={sheetPose(open, keyboard)}
        style={{ "--keyboard": `${keyboard}px` } as CSSProperties}
        className="fixed inset-x-2 mb-[calc(-1*var(--pan,0px))] bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 origin-bottom-right md:hidden"
      >
        <TaskAdd {...props} docked onOpenChange={onOpenChange} />
      </motion.div>
    </>,
    document.body,
  );
}
