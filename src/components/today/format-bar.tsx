"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icon";
import { t } from "@/lib/i18n";
import type { BlockType } from "@/lib/rules/note";
import { hasFormat, toggleFormat, type Format } from "./rich-text";

const GAP = 8;
const FORMATS: { key: Format; mark: string; className: string; label: () => string }[] = [
  { key: "bold", mark: "B", className: "font-extrabold", label: () => t("Жирный") },
  { key: "italic", mark: "I", className: "italic", label: () => t("Курсив") },
  { key: "strike", mark: "S", className: "line-through", label: () => t("Зачёркнутый") },
  { key: "code", mark: "<>", className: "font-mono text-xs", label: () => t("Код") },
];
const BLOCKS: { type: BlockType; mark: ReactNode; label: () => string }[] = [
  { type: "h1", mark: "H1", label: () => t("Заголовок {0}", 1) },
  { type: "h2", mark: "H2", label: () => t("Заголовок {0}", 2) },
  {
    type: "bullet",
    mark: <Icon path="M2.5 4h.01M2.5 8h.01M2.5 12h.01M6 4h7.5M6 8h7.5M6 12h7.5" />,
    label: () => t("Список"),
  },
  {
    type: "check",
    mark: (
      <Icon path="M4 2.5h8A1.5 1.5 0 0 1 13.5 4v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12V4A1.5 1.5 0 0 1 4 2.5ZM5.5 8.2l1.8 1.8 3.2-3.8" />
    ),
    label: () => t("Пункт"),
  },
  { type: "quote", mark: <Icon path="M3 3v10M6.5 5.5h7M6.5 10.5h5" />, label: () => t("Цитата") },
];

/** Панель над выделенным текстом заметки: вид букв и во что превратить строку. */
export function FormatBar({
  root,
  typeOf,
  onBlock,
}: {
  root: RefObject<HTMLElement | null>;
  typeOf: (id: string) => BlockType | undefined;
  onBlock: (id: string, type: BlockType) => void;
}) {
  const [on, setOn] = useState<{ id: string; box: DOMRect; formats: Format[] } | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const look = () => {
      const selection = getSelection();
      const node = selection?.anchorNode;
      const field = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(
        "[data-block]",
      );
      if (!selection || selection.isCollapsed || !field || !root.current?.contains(field)) {
        return setOn(null);
      }
      setOn({
        id: field.dataset.block!,
        box: selection.getRangeAt(0).getBoundingClientRect(),
        formats: FORMATS.map(({ key }) => key).filter(hasFormat),
      });
    };
    document.addEventListener("selectionchange", look);
    // Панель дела прокручивают: панель кнопок едет вместе с текстом.
    window.addEventListener("scroll", look, true);
    window.addEventListener("resize", look);
    return () => {
      document.removeEventListener("selectionchange", look);
      window.removeEventListener("scroll", look, true);
      window.removeEventListener("resize", look);
    };
  }, [root]);

  useLayoutEffect(() => {
    const box = bar.current;
    if (!box || !on) return;
    const { offsetWidth: width, offsetHeight: height } = box;
    const left = on.box.left + on.box.width / 2 - width / 2;
    box.style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`;
    // На телефоне сверху стоит системное меню «Копировать», поэтому панель снизу.
    const below = matchMedia("(pointer: coarse)").matches || on.box.top - height - GAP < GAP;
    box.style.top = `${below ? on.box.bottom + GAP : on.box.top - height - GAP}px`;
  }, [on]);

  if (!on) return null;
  const type = typeOf(on.id);
  const button = (
    key: string,
    label: string,
    mark: ReactNode,
    active: boolean,
    onPress: () => void,
    className = "",
  ) => (
    <button
      key={key}
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      onClick={onPress}
      className={`grid h-8 min-w-8 place-items-center rounded-lg px-1.5 text-sm transition-colors pointer-coarse:h-11 pointer-coarse:w-9 ${
        active ? "bg-primary/20 text-primary" : "text-foreground/85 hover:bg-white/10"
      } ${className}`}
    >
      {mark}
    </button>
  );

  return createPortal(
    <div
      ref={bar}
      role="toolbar"
      aria-label={t("Оформление текста")}
      data-keep-peek
      // Нажатие не должно снять выделение.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
      className="fixed z-40 flex max-w-[calc(100vw-1rem)] items-center gap-0.5 rounded-control border border-white/10 bg-raised p-1 shadow-xl shadow-black/50"
    >
      {FORMATS
        // Заголовок и так жирный.
        .filter(({ key }) => key !== "bold" || !type?.startsWith("h"))
        .map(({ key, mark, className, label }) =>
          button(
            key,
            label(),
            mark,
            on.formats.includes(key),
            () => {
              toggleFormat(key);
              document.dispatchEvent(new Event("selectionchange"));
            },
            className,
          ),
        )}
      <span aria-hidden className="mx-1 h-5 w-px bg-white/10" />
      {BLOCKS.map((block) =>
        button(block.type, block.label(), block.mark, block.type === type, () =>
          onBlock(on.id, block.type === type ? "text" : block.type),
        ),
      )}
    </div>,
    document.body,
  );
}
