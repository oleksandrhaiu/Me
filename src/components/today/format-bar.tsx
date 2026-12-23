"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { readLink, type BlockType } from "@/lib/rules/note";
import {
  hasFormat,
  linkIn,
  placeCaret,
  selectionIn,
  setLink,
  toggleFormat,
  type Format,
} from "./rich-text";

const GAP = 8;
const isInput = (target: EventTarget) => target instanceof HTMLInputElement;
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

interface Spot {
  start: number;
  end: number;
  href: string;
}

/** «example.com/page» без протокола и хвоста. */
const shortLink = (href: string) =>
  href.replace(/^(https?:\/\/(www\.)?|mailto:)/, "").replace(/\/$/, "");

/**
 * Панель над выделенным текстом заметки: вид букв, ссылка и во что превратить строку. Курсор
 * стоит в ссылке — вместо кнопок её адрес: открыть, поправить, убрать.
 */
export function FormatBar({
  root,
  typeOf,
  onBlock,
}: {
  root: RefObject<HTMLElement | null>;
  typeOf: (id: string) => BlockType | undefined;
  onBlock: (id: string, type: BlockType) => void;
}) {
  const [on, setOn] = useState<{
    id: string;
    box: DOMRect;
    formats: Format[];
    link: Spot | null;
    /** Выделения нет, курсор просто стоит в ссылке. */
    caret: boolean;
  } | null>(null);
  // Пока вводят адрес, выделение уходит в поле: место в строке помним сами.
  const [edit, setEdit] = useState<(Spot & { field: HTMLElement; wrong: boolean }) | null>(null);
  const editing = edit !== null;
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing) return;
    const look = () => {
      const selection = getSelection();
      const node = selection?.anchorNode;
      const field = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>(
        "[data-block]",
      );
      if (!selection || !field || !root.current?.contains(field)) return setOn(null);
      const caret = selection.isCollapsed;
      const link = linkIn(field);
      const anchor = (node instanceof Element ? node : node?.parentElement)?.closest("a");
      if (caret && (!link || !anchor)) return setOn(null);
      setOn({
        id: field.dataset.block!,
        box: (caret && anchor ? anchor : selection.getRangeAt(0)).getBoundingClientRect(),
        link,
        caret,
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
  }, [root, editing]);

  /** Поле адреса — для выделенного текста, а если это уже ссылка, для неё всей. */
  function startEdit() {
    const field = on && root.current?.querySelector<HTMLElement>(`[data-block="${on.id}"]`);
    if (!field) return;
    setEdit({ ...(on.link ?? { ...selectionIn(field), href: "" }), field, wrong: false });
  }
  const start = useRef(startEdit);
  useEffect(() => {
    start.current = startEdit;
  });
  const shown = on !== null;
  useEffect(() => {
    if (!shown || editing) return;
    const onKey = (event: KeyboardEvent) => {
      // code, а не key: в русской раскладке на этой клавише «л».
      if (event.code !== "KeyK" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      start.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, editing]);
  useEffect(() => {
    if (!editing) return;
    const onDown = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setEdit(null);
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, [editing]);

  function finish(href: string | null) {
    if (!edit) return;
    setEdit(null);
    setOn(null);
    setLink(edit.field, edit.start, edit.end, href);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Поле внутри формы задачи быть не может, но наружу отправку всё равно не пускаем.
    event.stopPropagation();
    const value = String(new FormData(event.currentTarget).get("href")).trim();
    const href = readLink(value);
    if (value && !href) return setEdit((current) => current && { ...current, wrong: true });
    finish(href);
  }
  function unlink() {
    const field = on && root.current?.querySelector<HTMLElement>(`[data-block="${on.id}"]`);
    if (!field || !on.link) return;
    setLink(field, on.link.start, on.link.end, null);
  }

  useLayoutEffect(() => {
    const box = bar.current;
    if (!box || !on) return;
    const { offsetWidth: width, offsetHeight: height } = box;
    const left = on.box.left + on.box.width / 2 - width / 2;
    box.style.left = `${Math.max(GAP, Math.min(left, window.innerWidth - width - GAP))}px`;
    // На телефоне сверху стоит системное меню «Копировать», поэтому панель снизу.
    const below = matchMedia("(pointer: coarse)").matches || on.box.top - height - GAP < GAP;
    box.style.top = `${below ? on.box.bottom + GAP : on.box.top - height - GAP}px`;
  }, [on, edit]);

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
      className={`grid h-8 min-w-8 place-items-center rounded-lg px-1.5 text-sm transition-colors pointer-coarse:h-11 pointer-coarse:w-8 ${
        active ? "bg-primary/20 text-primary" : "text-foreground/85 hover:bg-foreground/10"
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
      onPointerDown={(event) => !isInput(event.target) && event.preventDefault()}
      onMouseDown={(event) => !isInput(event.target) && event.preventDefault()}
      className="pop-in fixed z-40 flex max-w-[calc(100vw-1rem)] items-center gap-0.5 rounded-control border border-foreground/10 bg-raised p-1 shadow-xl shadow-shade/50"
    >
      {edit ? (
        <form onSubmit={submit} className="flex min-w-0 items-center gap-1">
          <input
            autoFocus
            name="href"
            defaultValue={edit.href}
            inputMode="url"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={2000}
            aria-label={t("Адрес ссылки")}
            aria-invalid={edit.wrong}
            placeholder={edit.wrong ? t("Это не похоже на ссылку") : t("Вставь ссылку")}
            onInput={() => edit.wrong && setEdit({ ...edit, wrong: false })}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              event.preventDefault();
              event.stopPropagation();
              setEdit(null);
              edit.field.focus({ preventScroll: true });
              placeCaret(edit.field, edit.end);
            }}
            className={`h-8 w-64 min-w-0 rounded-lg bg-foreground/5 px-2.5 text-sm outline-none pointer-coarse:h-11 pointer-coarse:text-base ${
              edit.wrong ? "text-danger" : ""
            }`}
          />
          <button
            type="submit"
            aria-label={t("Готово")}
            title={t("Готово")}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-primary transition-colors hover:bg-foreground/10 pointer-coarse:size-11"
          >
            <Icon path={ICONS.check} />
          </button>
        </form>
      ) : on.caret && on.link ? (
        <>
          <a
            href={on.link.href}
            target="_blank"
            rel="noopener noreferrer"
            title={on.link.href}
            className="flex h-8 max-w-56 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-primary transition-colors hover:bg-foreground/10 pointer-coarse:h-11"
          >
            <span className="truncate">{shortLink(on.link.href)}</span>
            <Icon path="M5 11l6-6M6 5h5v5" className="size-3.5 shrink-0" />
          </a>
          {button("edit", t("Изменить ссылку"), <Icon path={ICONS.edit} />, false, startEdit)}
          {button("unlink", t("Убрать ссылку"), <Icon path={ICONS.cross} />, false, unlink)}
        </>
      ) : (
        <>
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
          {button("link", t("Ссылка"), <Icon path={ICONS.link} />, on.link !== null, startEdit)}
          <span aria-hidden className="mx-1 h-5 w-px bg-foreground/10" />
          {BLOCKS.map((block) =>
            button(block.type, block.label(), block.mark, block.type === type, () =>
              onBlock(on.id, block.type === type ? "text" : block.type),
            ),
          )}
        </>
      )}
    </div>,
    document.body,
  );
}
