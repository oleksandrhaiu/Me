"use client";

import { t } from "@/lib/i18n";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { resizeImage, uploadImage } from "@/lib/resize-image";
import {
  MAX_NOTE,
  numberAt,
  readBlock,
  readInline,
  readNote,
  writeNote,
  type Block,
  type BlockType,
  type Inline,
} from "@/lib/rules/note";
import { Check } from "./check";
import { findCommands, slashAt, type Command, type Slash } from "./note-commands";
import { useToday } from "./today-provider";

const AUTOSAVE_MS = 800;
const MAX_IMAGE_SIDE = 1600;

interface Row extends Block {
  id: string;
  /** Картинка ещё загружается, показываем её с устройства. */
  preview?: string;
}

const STYLE: Partial<Record<BlockType, string>> = {
  h1: "text-2xl leading-tight font-bold",
  h2: "text-xl leading-tight font-bold",
  h3: "text-lg leading-snug font-bold",
  h4: "font-bold",
  h5: "text-sm font-bold",
  h6: "text-sm font-bold text-muted",
  quote: "border-l-2 border-primary/60 pl-3 text-muted",
};
const INLINE_STYLE: Record<NonNullable<Inline["style"]>, string> = {
  bold: "font-bold",
  italic: "italic",
  strike: "line-through",
  code: "rounded-md bg-white/8 px-1 font-mono text-[0.9em]",
};
const marked = (text: string) => readInline(text).some(({ style }) => style);
const PLACEHOLDER: Partial<Record<BlockType, string>> = {
  get text() {
    return t("/ для блоков");
  },
  get bullet() {
    return t("Список");
  },
  get number() {
    return t("Список");
  },
  get check() {
    return t("Пункт");
  },
  get quote() {
    return t("Цитата");
  },
};
/** Эти блоки продолжаются по Enter. */
const CONTINUES: BlockType[] = ["bullet", "number", "check"];
const hasText = ({ type }: Block) => type !== "line" && type !== "image";

const toRow = (block: Block): Row => ({ ...block, id: crypto.randomUUID() });

/** Холст из блоков: «/h1» в любом месте строки, плюс слева от неё или разметка вроде «# » и «- ». */
export function NoteEditor({ value, onSave }: { value: string; onSave: (note: string) => void }) {
  const { showToast } = useToday();
  const [rows, setRows] = useState<Row[]>(() => readNote(value).map(toRow));
  const [menu, setMenu] = useState<{ id: string; at: Point } | null>(null);
  const [slash, setSlash] = useState<
    (Slash & { id: string; at: Point; above: number; active: number }) | null
  >(null);
  /** Меню закрыли клавишей Esc: для этого «/» оно больше не открывается. */
  const dismissed = useRef<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const target = useRef<string | null>(null);
  const caret = useRef<{ id: string; at: number } | null>(null);

  const saved = useRef(value);
  const save = useRef(() => {});
  useEffect(() => {
    save.current = () => {
      const note = writeNote(rows.filter(({ preview }) => !preview));
      if (note === saved.current || note.length > MAX_NOTE) return;
      saved.current = note;
      onSave(note);
    };
  });
  useEffect(() => {
    const timer = setTimeout(() => save.current(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [rows]);
  useEffect(() => () => save.current(), []);

  useLayoutEffect(() => {
    if (!caret.current) return;
    const { id, at } = caret.current;
    caret.current = null;
    const field = root.current?.querySelector<HTMLTextAreaElement>(`[data-block="${id}"]`);
    field?.focus();
    field?.setSelectionRange(at, at);
  });

  const patch = (id: string, change: Partial<Row>) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));

  function insertAfter(id: string, added: Row[]) {
    setRows((current) => {
      const index = current.findIndex((row) => row.id === id);
      return current.toSpliced(index + 1, 0, ...added);
    });
  }

  function remove(id: string) {
    const index = rows.findIndex((row) => row.id === id);
    const next = rows.filter((row) => row.id !== id);
    if (next.length === 0) next.push(toRow({ type: "text", text: "" }));
    const neighbour = next.slice(0, Math.max(1, index)).findLast(hasText);
    if (neighbour) caret.current = { id: neighbour.id, at: neighbour.text.length };
    setRows(next);
  }

  /** Ставит блок вместо пустой строки, а после занятой добавляет новый. */
  function place(id: string, type: BlockType, text?: string, at?: number) {
    const found = rows.find((item) => item.id === id);
    if (!found) return;
    const row = { ...found, text: text ?? found.text };
    setMenu(null);
    if (type !== "line" && hasText(row)) {
      caret.current = { id, at: at ?? row.text.length };
      patch(id, { type, text: row.text, done: type === "check" ? false : undefined });
      return;
    }
    const added = toRow({ type, text: "" });
    const after = toRow({ type: "text", text: "" });
    const block = type === "line" ? [added, after] : [added];
    caret.current = { id: block.at(-1)!.id, at: 0 };
    setRows((current) => {
      const index = current.findIndex((item) => item.id === id);
      const empty = hasText(row) && !row.text;
      return current.toSpliced(index, 1, ...(empty ? [] : [row]), ...block);
    });
  }

  function pickImage(id: string) {
    target.current = id;
    setMenu(null);
    file.current?.click();
  }

  /** Убирает «/h1» из строки и превращает её в выбранный блок. */
  function apply(row: Row, { start, end }: Slash, { type }: Command) {
    const text = row.text.slice(0, start) + row.text.slice(end);
    setSlash(null);
    if (type !== "image") return place(row.id, type, text, start);
    patch(row.id, { text });
    pickImage(row.id);
  }

  async function addImage(id: string, source: Blob) {
    const row = { ...toRow({ type: "image", text: "" }), preview: URL.createObjectURL(source) };
    const after = toRow({ type: "text", text: "" });
    insertAfter(id, [row, after]);
    caret.current = { id: after.id, at: 0 };
    try {
      const image = await resizeImage(source, { maxSide: MAX_IMAGE_SIDE });
      const uploaded = await uploadImage<{ id: string }>("/api/images", image);
      patch(row.id, { text: uploaded.id, preview: undefined });
    } catch (error) {
      setRows((current) => current.filter((item) => item.id !== row.id));
      showToast({ id: "image", title: (error as Error).message, tone: "error" });
    } finally {
      URL.revokeObjectURL(row.preview);
    }
  }

  function onChange(row: Row, text: string, field: HTMLTextAreaElement) {
    const at = field.selectionStart;
    // «/h1» и пробел ставят блок сразу, без выбора в меню.
    if (slash?.id === row.id && text[at - 1] === " ") {
      const typed = slashAt(text, at - 1);
      const command =
        typed &&
        findCommands(typed.query).find(({ keys }) => keys.includes(typed.query.toLowerCase()));
      if (command) return apply({ ...row, text }, { ...typed, end: at }, command);
    }
    const typed = slashAt(text, at);
    if (!typed) dismissed.current = null;
    if (
      typed &&
      dismissed.current !== `${row.id}:${typed.start}` &&
      findCommands(typed.query).length
    ) {
      const box = field.getBoundingClientRect();
      setSlash({
        ...typed,
        id: row.id,
        at: { x: box.left, y: box.bottom + 4 },
        above: box.top - 4,
        active: 0,
      });
    } else {
      setSlash(null);
    }
    // «# », «- », «[] » в начале строки превращают её в нужный блок.
    if (row.type === "text" && !/^(#{1,6}|[-*]|\d{1,3}[.)]|>|\[[ xXхХ]?\]) /.test(row.text)) {
      const block = readBlock(text);
      if (block.type === "line") return place(row.id, "line");
      if (block.type !== "text" && block.type !== "image") {
        caret.current = { id: row.id, at: 0 };
        return patch(row.id, block);
      }
    }
    patch(row.id, { text });
  }

  const commands = slash ? findCommands(slash.query) : [];

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, row: Row, index: number) {
    const field = event.currentTarget;
    const { selectionStart: start, selectionEnd: end } = field;
    if (event.nativeEvent.isComposing) return;

    if (slash?.id === row.id) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) {
        event.preventDefault();
        return setSlash({
          ...slash,
          active: (slash.active + step + commands.length) % commands.length,
        });
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        return apply(row, slash, commands[slash.active]);
      }
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (!row.text && row.type !== "text") return patch(row.id, { type: "text", done: undefined });
      const next = toRow({
        type: CONTINUES.includes(row.type) ? row.type : "text",
        text: row.text.slice(end),
      });
      patch(row.id, { text: row.text.slice(0, start) });
      insertAfter(row.id, [next]);
      caret.current = { id: next.id, at: 0 };
      return;
    }
    if (event.key === "Backspace" && start === 0 && end === 0) {
      if (row.type !== "text") {
        event.preventDefault();
        return patch(row.id, { type: "text", done: undefined });
      }
      const before = rows[index - 1];
      if (!before) return;
      event.preventDefault();
      if (!hasText(before)) return setRows(rows.filter(({ id }) => id !== before.id));
      caret.current = { id: before.id, at: before.text.length };
      setRows(
        rows
          .filter(({ id }) => id !== row.id)
          .map((item) =>
            item.id === before.id ? { ...item, text: before.text + row.text } : item,
          ),
      );
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const up = event.key === "ArrowUp";
      const line = parseFloat(getComputedStyle(field).lineHeight);
      const single = field.scrollHeight < line * 2;
      if (!single && (up ? start > 0 : end < row.text.length)) return;
      const next = up
        ? rows.slice(0, index).findLast(hasText)
        : rows.slice(index + 1).find(hasText);
      if (!next) return;
      event.preventDefault();
      caret.current = { id: next.id, at: Math.min(start, next.text.length) };
      setRows([...rows]);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>, row: Row) {
    const image = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
    if (image) {
      event.preventDefault();
      return void addImage(row.id, image);
    }
    const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    if (!text.includes("\n")) return;
    event.preventDefault();
    const { selectionStart: start, selectionEnd: end } = event.currentTarget;
    const lines = text.split("\n");
    const [first, ...others] = lines;
    const tail = row.text.slice(end);
    const blank = !row.text && row.type === "text";
    const added = others.map((line) => toRow(readBlock(line)));
    const last = added.at(-1)!;
    const at = last.text.length;
    if (hasText(last)) last.text += tail;
    patch(row.id, blank ? readBlock(first) : { text: row.text.slice(0, start) + first });
    insertAfter(row.id, added);
    caret.current = { id: last.id, at };
  }

  const slashRow = rows.find(({ id }) => id === slash?.id);
  const menuRow = rows.find(({ id }) => id === menu?.id);
  const size = writeNote(rows).length;

  return (
    <div
      ref={root}
      aria-label={t("Заметка")}
      role="group"
      onClick={(event) => {
        // Нажатие под текстом ставит курсор в последнюю строку.
        if (event.target !== event.currentTarget) return;
        const last = rows.at(-1)!;
        if (hasText(last)) {
          caret.current = { id: last.id, at: last.text.length };
          setRows([...rows]);
        } else {
          const added = toRow({ type: "text", text: "" });
          caret.current = { id: added.id, at: 0 };
          setRows([...rows, added]);
        }
      }}
      className="-ml-5 flex min-h-72 flex-1 cursor-text flex-col pb-10 md:-ml-8"
    >
      {rows.map((row, index) => (
        <div key={row.id} className="group/block relative flex items-start pl-5 md:pl-8">
          <button
            type="button"
            aria-label={t("Добавить блок")}
            title={t("Добавить блок")}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              setMenu({ id: row.id, at: { x: box.left, y: box.bottom + 4 } });
            }}
            className="absolute top-1 left-0 grid h-6 w-5 md:left-1 md:w-6 place-items-center rounded-md text-muted opacity-0 transition group-focus-within/block:opacity-100 group-hover/block:opacity-100 hover:bg-white/10 hover:text-foreground focus-visible:opacity-100"
          >
            <Icon path={ICONS.plus} />
          </button>
          {row.type === "bullet" && (
            <span aria-hidden className="w-5 shrink-0 py-1 text-center leading-6 text-muted">
              •
            </span>
          )}
          {row.type === "number" && (
            <span
              aria-hidden
              className="min-w-5 shrink-0 py-1 pr-1.5 leading-6 text-muted tabular-nums"
            >
              {numberAt(rows, index)}.
            </span>
          )}
          {row.type === "check" && (
            <button
              type="button"
              role="checkbox"
              aria-checked={row.done ?? false}
              aria-label={row.text || t("Пункт")}
              onClick={() => patch(row.id, { done: !row.done })}
              className="group/check mt-1.5 mr-2 shrink-0"
            >
              <Check small done={row.done ?? false} />
            </button>
          )}
          {row.type === "line" ? (
            <RemovableBlock label={t("линию")} onRemove={() => remove(row.id)}>
              <hr className="my-3 border-white/15" />
            </RemovableBlock>
          ) : row.type === "image" ? (
            <RemovableBlock label={t("картинку")} onRemove={() => remove(row.id)}>
              {/* Картинка закрыта входом в аккаунт, готовый загрузчик Next её не откроет. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={row.preview ?? `/api/images/${row.text}`}
                alt={t("Картинка из заметки")}
                className={`my-1.5 max-h-96 max-w-full rounded-control transition-opacity ${row.preview ? "opacity-50" : ""}`}
              />
            </RemovableBlock>
          ) : (
            <div className="grid min-w-0 flex-1">
              <textarea
                data-block={row.id}
                aria-label={t("Строка заметки")}
                rows={1}
                value={row.text}
                placeholder={
                  rows.length === 1 && row.type === "text"
                    ? t("Пиши здесь. / — заголовки, списки, картинки")
                    : (PLACEHOLDER[row.type] ?? t("Заголовок {0}", row.type[1]))
                }
                onChange={(event) => onChange(row, event.target.value, event.target)}
                onKeyDown={(event) => onKeyDown(event, row, index)}
                onPaste={(event) => onPaste(event, row)}
                onBlur={() => {
                  setSlash(null);
                  save.current();
                }}
                className={`peer field-sizing-content w-full min-w-0 resize-none [grid-area:1/1] bg-transparent py-1 outline-none ${rows.length === 1 || row.type !== "text" ? "placeholder:text-muted/60" : "placeholder:text-transparent focus:placeholder:text-muted/60"} ${STYLE[row.type] ?? "leading-6"} ${
                  row.type === "check" && row.done ? "text-muted line-through" : ""
                } ${marked(row.text) ? "not-focus:text-transparent" : ""}`}
              />
              {/* Пока строку не правят, видно оформление, а не звёздочки. */}
              {marked(row.text) && (
                <p
                  aria-hidden
                  className={`pointer-events-none min-w-0 py-1 break-words [grid-area:1/1] whitespace-pre-wrap peer-focus:hidden ${STYLE[row.type] ?? "leading-6"} ${
                    row.type === "check" && row.done ? "text-muted line-through" : ""
                  }`}
                >
                  {readInline(row.text).map(({ text, style }, part) => (
                    <span key={part} className={style && INLINE_STYLE[style]}>
                      {text}
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
        </div>
      ))}
      {size > MAX_NOTE && (
        <p role="alert" className="pl-5 md:pl-8 text-sm text-danger">
          {t("Заметка слишком длинная: последнее не сохранится")}
        </p>
      )}
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const image = event.target.files?.[0];
          event.target.value = "";
          if (image && target.current) void addImage(target.current, image);
        }}
      />
      {slash && slashRow && (
        <Popover
          passive
          label={t("Блоки")}
          at={slash.at}
          above={slash.above}
          onClose={() => {
            dismissed.current = `${slash.id}:${slash.start}`;
            setSlash(null);
          }}
        >
          <CommandList
            commands={commands}
            selected={commands[slash.active]?.type}
            onPick={(command) => apply(slashRow, slash, command)}
          />
        </Popover>
      )}
      {menu && menuRow && (
        <Popover label={t("Блок")} at={menu.at} onClose={() => setMenu(null)}>
          <CommandList
            commands={findCommands("")}
            selected={menuRow.type}
            onPick={({ type }) => (type === "image" ? pickImage(menu.id) : place(menu.id, type))}
          />
          {rows.length > 1 && (
            <MenuItem
              selected={false}
              onSelect={() => {
                setMenu(null);
                remove(menu.id);
              }}
            >
              <Icon path={ICONS.trash} className="size-5 text-danger" />
              <span className="text-danger">{t("Удалить строку")}</span>
            </MenuItem>
          )}
        </Popover>
      )}
    </div>
  );
}

function CommandList({
  commands,
  selected,
  onPick,
}: {
  commands: Command[];
  selected?: BlockType;
  onPick: (command: Command) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  return (
    <div ref={list} className="flex max-h-80 flex-col overflow-y-auto overscroll-contain">
      {commands.map((command) => (
        <MenuItem
          key={command.type}
          selected={command.type === selected}
          onSelect={() => onPick(command)}
        >
          <span aria-hidden className="w-6 text-center font-bold text-muted">
            {command.mark}
          </span>
          <span className="flex-1">{command.label}</span>
          {command.hint && (
            <span aria-hidden className="font-mono text-xs text-muted">
              {command.hint}
            </span>
          )}
        </MenuItem>
      ))}
    </div>
  );
}

function RemovableBlock({
  label,
  onRemove,
  children,
}: {
  label: string;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-w-0 flex-1 cursor-default">
      {children}
      <button
        type="button"
        aria-label={t("Убрать {0}", label)}
        title={t("Убрать")}
        onClick={onRemove}
        className="absolute top-0 right-0 grid size-8 place-items-center rounded-lg bg-raised/90 text-muted opacity-0 transition group-hover/block:opacity-100 hover:text-danger focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <Icon path={ICONS.trash} />
      </button>
    </div>
  );
}
