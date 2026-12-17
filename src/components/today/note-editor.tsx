"use client";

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
  readNote,
  writeNote,
  type Block,
  type BlockType,
} from "@/lib/rules/note";
import { Check } from "./check";
import { useToday } from "./today-provider";

const AUTOSAVE_MS = 800;
const MAX_IMAGE_SIDE = 1600;

interface Row extends Block {
  id: string;
  /** Картинка ещё загружается, показываем её с устройства. */
  preview?: string;
}

const HEADINGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;
const OPTIONS: { type: BlockType; mark: string; label: string }[] = [
  { type: "text", mark: "Aa", label: "Текст" },
  { type: "bullet", mark: "•", label: "Список" },
  { type: "number", mark: "1.", label: "Нумерованный" },
  { type: "check", mark: "☑", label: "С галочками" },
  { type: "quote", mark: "❝", label: "Цитата" },
  { type: "line", mark: "—", label: "Линия" },
];
const STYLE: Partial<Record<BlockType, string>> = {
  h1: "text-2xl leading-tight font-bold",
  h2: "text-xl leading-tight font-bold",
  h3: "text-lg leading-snug font-bold",
  h4: "font-bold",
  h5: "text-sm font-bold",
  h6: "text-sm font-bold text-muted",
  quote: "border-l-2 border-primary/60 pl-3 text-muted",
};
/** Эти блоки продолжаются по Enter. */
const CONTINUES: BlockType[] = ["bullet", "number", "check"];
const hasText = ({ type }: Block) => type !== "line" && type !== "image";

const toRow = (block: Block): Row => ({ ...block, id: crypto.randomUUID() });

/** Заметка из блоков: плюс слева от строки, «/» в пустой строке или разметка вроде «# » и «- ». */
export function NoteEditor({ value, onSave }: { value: string; onSave: (note: string) => void }) {
  const { showToast } = useToday();
  const [rows, setRows] = useState<Row[]>(() => readNote(value).map(toRow));
  const [menu, setMenu] = useState<{ id: string; at: Point } | null>(null);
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
  function place(id: string, type: BlockType) {
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    setMenu(null);
    if (type !== "line" && hasText(row)) {
      caret.current = { id, at: row.text.length };
      patch(id, { type, done: type === "check" ? false : undefined });
      return;
    }
    const added = toRow({ type, text: "" });
    const after = toRow({ type: "text", text: "" });
    const block = type === "line" ? [added, after] : [added];
    caret.current = { id: block.at(-1)!.id, at: 0 };
    setRows((current) => {
      const index = current.findIndex((item) => item.id === id);
      const empty = hasText(row) && !row.text;
      return current.toSpliced(empty ? index : index + 1, empty ? 1 : 0, ...block);
    });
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

  function onChange(row: Row, text: string) {
    if (row.type === "text" && text === "/" && !row.text) {
      const box = root.current
        ?.querySelector(`[data-block="${row.id}"]`)
        ?.getBoundingClientRect();
      setMenu({ id: row.id, at: { x: box?.left ?? 0, y: (box?.bottom ?? 0) + 4 } });
      return;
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

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>, row: Row, index: number) {
    const field = event.currentTarget;
    const { selectionStart: start, selectionEnd: end } = field;
    if (event.nativeEvent.isComposing) return;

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
          .map((item) => (item.id === before.id ? { ...item, text: before.text + row.text } : item)),
      );
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const up = event.key === "ArrowUp";
      const line = parseFloat(getComputedStyle(field).lineHeight);
      const single = field.scrollHeight < line * 2;
      if (!single && (up ? start > 0 : end < row.text.length)) return;
      const next = up ? rows.slice(0, index).findLast(hasText) : rows.slice(index + 1).find(hasText);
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

  const menuRow = rows.find(({ id }) => id === menu?.id);
  const size = writeNote(rows).length;

  return (
    <div
      ref={root}
      aria-label="Заметка"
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
      className="-ml-5 flex min-h-48 flex-1 cursor-text flex-col pb-10 md:-ml-8"
    >
      {rows.map((row, index) => (
        <div key={row.id} className="group/block relative flex items-start pl-5 md:pl-8">
          <button
            type="button"
            aria-label="Добавить блок"
            title="Добавить блок"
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
            <span aria-hidden className="min-w-5 shrink-0 py-1 pr-1.5 leading-6 text-muted tabular-nums">
              {numberAt(rows, index)}.
            </span>
          )}
          {row.type === "check" && (
            <button
              type="button"
              role="checkbox"
              aria-checked={row.done ?? false}
              aria-label={row.text || "Пункт"}
              onClick={() => patch(row.id, { done: !row.done })}
              className="group/check mt-1.5 mr-2 shrink-0"
            >
              <Check small done={row.done ?? false} />
            </button>
          )}
          {row.type === "line" ? (
            <RemovableBlock label="линию" onRemove={() => remove(row.id)}>
              <hr className="my-3 border-white/15" />
            </RemovableBlock>
          ) : row.type === "image" ? (
            <RemovableBlock label="картинку" onRemove={() => remove(row.id)}>
              {/* Картинка закрыта входом в аккаунт, готовый загрузчик Next её не откроет. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={row.preview ?? `/api/images/${row.text}`}
                alt="Картинка из заметки"
                className={`my-1.5 max-h-96 max-w-full rounded-control transition-opacity ${row.preview ? "opacity-50" : ""}`}
              />
            </RemovableBlock>
          ) : (
            <textarea
              data-block={row.id}
              aria-label="Строка заметки"
              rows={1}
              value={row.text}
              placeholder={
                rows.length === 1 && row.type === "text"
                  ? "Заметка. «/» — блоки"
                  : row.type[0] === "h"
                    ? `Заголовок ${row.type[1]}`
                    : undefined
              }
              onChange={(event) => onChange(row, event.target.value)}
              onKeyDown={(event) => onKeyDown(event, row, index)}
              onPaste={(event) => onPaste(event, row)}
              onBlur={() => save.current()}
              className={`field-sizing-content min-w-0 flex-1 resize-none bg-transparent py-1 outline-none placeholder:text-muted/60 ${STYLE[row.type] ?? "leading-6"} ${
                row.type === "check" && row.done ? "text-muted line-through" : ""
              }`}
            />
          )}
        </div>
      ))}
      {size > MAX_NOTE && (
        <p role="alert" className="pl-5 md:pl-8 text-sm text-danger">
          Заметка слишком длинная: последнее не сохранится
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
      {menu && menuRow && (
        <Popover label="Блок" at={menu.at} onClose={() => setMenu(null)}>
          <div role="group" aria-label="Заголовок" className="grid grid-cols-6 gap-1 p-1">
            {HEADINGS.map((type) => (
              <button
                key={type}
                type="button"
                aria-label={`Заголовок ${type[1]}`}
                aria-pressed={menuRow.type === type}
                onClick={() => place(menu.id, type)}
                className="rounded-lg py-2 text-sm font-bold text-muted uppercase transition-colors hover:bg-white/10 hover:text-foreground aria-pressed:bg-primary/25 aria-pressed:text-foreground"
              >
                {type}
              </button>
            ))}
          </div>
          {OPTIONS.map(({ type, mark, label }) => (
            <MenuItem key={type} selected={menuRow.type === type} onSelect={() => place(menu.id, type)}>
              <span aria-hidden className="w-5 text-center text-muted">
                {mark}
              </span>
              {label}
            </MenuItem>
          ))}
          <MenuItem
            selected={false}
            onSelect={() => {
              target.current = menu.id;
              setMenu(null);
              file.current?.click();
            }}
          >
            <Icon path={ICONS.image} className="size-5 text-muted" />
            Картинка
          </MenuItem>
          {rows.length > 1 && (
            <MenuItem
              selected={false}
              onSelect={() => {
                setMenu(null);
                remove(menu.id);
              }}
            >
              <Icon path={ICONS.trash} className="size-5 text-danger" />
              <span className="text-danger">Удалить строку</span>
            </MenuItem>
          )}
        </Popover>
      )}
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
        aria-label={`Убрать ${label}`}
        title="Убрать"
        onClick={onRemove}
        className="absolute top-0 right-0 grid size-8 place-items-center rounded-lg bg-raised/90 text-muted opacity-0 transition group-hover/block:opacity-100 hover:text-danger focus-visible:opacity-100 pointer-coarse:opacity-100"
      >
        <Icon path={ICONS.trash} />
      </button>
    </div>
  );
}
