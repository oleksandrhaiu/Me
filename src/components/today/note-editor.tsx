"use client";

import { t } from "@/lib/i18n";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { resizeImage, uploadImage } from "@/lib/resize-image";
import { linkify } from "@/lib/rules/links";
import {
  MAX_NOTE,
  numberAt,
  plainText,
  readLink,
  readBlock,
  readNote,
  joinInline,
  sliceInline,
  writeNote,
  type Block,
  type BlockType,
} from "@/lib/rules/note";
import { Check } from "./check";
import { findCommands, slashAt, type Command, type Slash } from "./note-commands";
import { FormatBar } from "./format-bar";
import { pickedRange, toggleStyle, type Picked } from "./note-pick";
import {
  leaveInline,
  placeCaret,
  readRich,
  renderRich,
  selectionIn,
  setLink,
  settleLinks,
  settleMarks,
} from "./rich-text";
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

/** Пауза, после которой набор считается новым шагом отмены, и сколько шагов помним. */
const UNDO_PAUSE_MS = 700;
const MAX_UNDO = 100;

const lengthOf = (text: string) => plainText(text).length;
const toRow = (block: Block): Row => ({ ...block, id: crypto.randomUUID() });

/** Холст из блоков: «/h1» в любом месте строки, плюс слева от неё или разметка вроде «# » и «- ». */
export function NoteEditor({
  value,
  onSave,
  compose,
}: {
  value: string;
  onSave: (note: string) => void;
  /**
   * Заметка новой задачи, прямо в поле добавления: высота по тексту, каждая буква сразу уходит в
   * onSave. onSubmit — Cmd или Ctrl с Enter, onLeave — вернуться к названию (empty — заметка пуста).
   */
  compose?: { onSubmit: () => void; onLeave: (empty: boolean) => void };
}) {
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

  const live = compose !== undefined;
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
    if (live) return save.current();
    const timer = setTimeout(() => save.current(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [rows, live]);
  useEffect(() => () => save.current(), []);

  useLayoutEffect(() => {
    if (!caret.current) return;
    const { id, at } = caret.current;
    caret.current = null;
    const field = root.current?.querySelector<HTMLElement>(`[data-block="${id}"]`);
    if (!field) return;
    // В поле новой задачи крутим только саму заметку: Safari иначе сдвигает всю страницу.
    field.focus({ preventScroll: live });
    placeCaret(field, at);
    const box = live ? root.current?.parentElement : null;
    if (!box) return;
    const [line, view] = [field.getBoundingClientRect(), box.getBoundingClientRect()];
    if (line.bottom > view.bottom) box.scrollTop += line.bottom - view.bottom;
    else if (line.top < view.top) box.scrollTop -= view.top - line.top;
  });

  // Своя отмена: браузерная не знает о строках, которые добавила или склеила программа.
  const history = useRef({ list: [{ rows, id: "", at: 0 }], index: 0, time: 0, letters: false });
  useEffect(() => {
    const past = history.current;
    if (rows === past.list[past.index].rows || rows.some(({ preview }) => preview)) return;
    const field = document.activeElement?.closest<HTMLElement>("[data-block]");
    const step = {
      rows,
      id: field?.dataset.block ?? "",
      at: field ? selectionIn(field).start : 0,
    };
    // Набор подряд — один шаг, а новая строка и смена вида — всегда отдельные.
    const before = past.list[past.index].rows;
    const size = (list: Row[]) => list.reduce((sum, { text }) => sum + lengthOf(text), 0);
    const letters = rows.length === before.length && size(rows) !== size(before);
    const typing = letters && past.letters && Date.now() - past.time < UNDO_PAUSE_MS;
    past.letters = letters;
    past.list = [
      ...past.list.slice(typing ? 0 : -MAX_UNDO, typing ? past.index : past.index + 1),
      step,
    ];
    past.index = past.list.length - 1;
    past.time = Date.now();
  }, [rows]);

  function travel(by: 1 | -1) {
    const past = history.current;
    const step = past.list[past.index + by];
    if (!step) return;
    past.index += by;
    past.time = 0;
    const id = step.id || step.rows.findLast(hasText)?.id;
    const row = step.rows.find((item) => item.id === id);
    if (row) caret.current = { id: row.id, at: step.id ? step.at : lengthOf(row.text) };
    setSlash(null);
    setRows(step.rows);
  }
  // «Отменить» бывает и в меню браузера, и жестом на телефоне.
  const undo = useRef(travel);
  useEffect(() => {
    undo.current = travel;
  });
  useEffect(() => {
    const box = root.current;
    const onBefore = (event: InputEvent) => {
      if (!event.inputType.startsWith("history")) return;
      event.preventDefault();
      undo.current(event.inputType === "historyUndo" ? -1 : 1);
    };
    box?.addEventListener("beforeinput", onBefore);
    return () => box?.removeEventListener("beforeinput", onBefore);
  }, []);

  // Выделение целых строк, как в Notion. Каждая строка — своё поле, и браузер между ними не
  // выделяет, поэтому строки красим сами, а клавиши ловит вся заметка.
  const [picked, setPicked] = useState<Picked | null>(null);
  const range = pickedRange(rows, picked);
  const picking = range !== null;
  useEffect(() => {
    if (!picking) return;
    getSelection()?.removeAllRanges();
    root.current?.focus({ preventScroll: true });
    const onDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!root.current?.contains(target) && !target.closest("[role=dialog]")) setPicked(null);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [picking]);
  const head = picked?.head;
  useEffect(() => {
    if (!head) return;
    root.current?.querySelector(`[data-row="${head}"]`)?.scrollIntoView({ block: "nearest" });
  }, [head]);

  function pick(anchor: string, to: string) {
    setSlash(null);
    setPicked({ anchor, head: to });
  }
  const pickAll = () => pick(rows[0].id, rows.at(-1)!.id);

  /** Ставит added вместо выделенного, курсор — в конец последней строки с текстом. */
  function replacePicked(added: Row[]) {
    if (!range) return;
    const next = rows.toSpliced(range.from, range.to - range.from + 1, ...added);
    if (!next.some(hasText)) next.push(toRow({ type: "text", text: "" }));
    const last =
      added.findLast(hasText) ?? next.slice(0, range.from).findLast(hasText) ?? next.find(hasText)!;
    caret.current = { id: last.id, at: lengthOf(last.text) };
    setPicked(null);
    setRows(next);
  }

  function onPickedKey(event: KeyboardEvent<HTMLElement>) {
    if (!range || !picked || event.target !== event.currentTarget) return;
    const command = event.metaKey || event.ctrlKey;
    const chosen = rows.slice(range.from, range.to + 1);
    // Одни Shift, Cmd и Ctrl ничего не значат, а сочетания браузера вроде Cmd+R ему и оставляем.
    const handled = () => {
      event.preventDefault();
      // Next слушает события на document: там же экран задач ждёт Esc, N и Cmd+A.
      event.stopPropagation();
      event.nativeEvent.stopImmediatePropagation();
    };
    if (command) {
      if (event.key === "Enter" && compose) {
        handled();
        return compose.onSubmit();
      }
      const style = ({ KeyB: "bold", KeyI: "italic", KeyE: "code" } as const)[event.code];
      if (event.code === "KeyA") {
        handled();
        pickAll();
      } else if (event.code === "KeyC" || event.code === "KeyX") {
        handled();
        const cut = event.code === "KeyX";
        navigator.clipboard.writeText(writeNote(chosen)).then(
          // Не скопировалось — не удаляем: текст пропал бы совсем.
          () => cut && replacePicked([]),
          () => showToast({ id: "note", title: t("Не вышло скопировать"), tone: "error" }),
        );
      } else if (event.code === "KeyZ" || event.code === "KeyY") {
        handled();
        setPicked(null);
        travel(event.code === "KeyY" || event.shiftKey ? 1 : -1);
      } else if (style) {
        handled();
        const texts = toggleStyle(
          chosen.filter(hasText).map(({ text }) => text),
          style,
        );
        setRows(
          rows.map((row, index) =>
            index >= range.from && index <= range.to && hasText(row)
              ? { ...row, text: texts.shift()! }
              : row,
          ),
        );
      }
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      handled();
      const up = event.key === "ArrowUp";
      if (event.shiftKey) {
        const at = rows.findIndex(({ id }) => id === picked.head) + (up ? -1 : 1);
        if (rows[at]) setPicked({ ...picked, head: rows[at].id });
        return;
      }
      const next = up
        ? (rows.slice(0, range.from).findLast(hasText) ?? chosen.find(hasText))
        : (rows.slice(range.to + 1).find(hasText) ?? chosen.findLast(hasText));
      if (!next) return;
      caret.current = { id: next.id, at: lengthOf(next.text) };
      setPicked(null);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      handled();
      replacePicked([]);
    } else if (event.key === "Escape" || event.key === "Enter") {
      handled();
      const last = chosen.findLast(hasText);
      if (last) caret.current = { id: last.id, at: lengthOf(last.text) };
      setPicked(null);
    } else if (event.key.length === 1 && !event.altKey) {
      // Начали писать — новый текст встаёт вместо выделенного.
      handled();
      replacePicked([toRow({ type: "text", text: event.key === " " ? "" : event.key })]);
    }
  }

  // Мышью: повели из одной строки в другую — выделяются строки целиком. Shift и нажатие — до неё.
  const swept = useRef(false);
  function onSweep(event: ReactPointerEvent) {
    swept.current = false;
    if (event.button !== 0 || event.pointerType !== "mouse") return;
    const target = event.target as Element;
    if (target.closest("button")) return;
    const rowAt = (y: number) => {
      const lines = [...(root.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];
      return (lines.find((line) => y < line.getBoundingClientRect().bottom) ?? lines.at(-1))
        ?.dataset.row;
    };
    const start = rowAt(event.clientY);
    if (!start) return;
    const active = document.activeElement?.closest<HTMLElement>("[data-row]")?.dataset.row;
    const from = picked?.anchor ?? active;
    if (event.shiftKey && from && (picked || from !== start)) {
      event.preventDefault();
      swept.current = true;
      return pick(from, start);
    }
    setPicked(null);
    let over = start;
    const move = (next: PointerEvent) => {
      const row = rowAt(next.clientY);
      if (!row || (row === over && !swept.current)) return;
      // Браузер продолжает выделять буквы в первой строке.
      getSelection()?.removeAllRanges();
      swept.current = true;
      if (row !== over) pick(start, row);
      over = row;
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
  }

  /** Блок для всех выделенных строк сразу, если меню открыли у одной из них. */
  function placeMany(id: string, type: BlockType) {
    const index = rows.findIndex((row) => row.id === id);
    if (!range || index < range.from || index > range.to || type === "line") return place(id, type);
    setMenu(null);
    setRows(
      rows.map((row, at) =>
        at >= range.from && at <= range.to && hasText(row)
          ? { ...row, type, done: type === "check" ? false : undefined }
          : row,
      ),
    );
  }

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
    if (neighbour) caret.current = { id: neighbour.id, at: lengthOf(neighbour.text) };
    setRows(next);
  }

  /** Ставит блок вместо пустой строки, а после занятой добавляет новый. */
  function place(id: string, type: BlockType, text?: string, at?: number) {
    const found = rows.find((item) => item.id === id);
    if (!found) return;
    const row = { ...found, text: text ?? found.text };
    setMenu(null);
    if (type !== "line" && hasText(row)) {
      caret.current = { id, at: at ?? lengthOf(row.text) };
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
    const text = joinInline(sliceInline(row.text, 0, start), sliceInline(row.text, end));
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

  function onChange(row: Row, text: string, field: HTMLElement) {
    const at = selectionIn(field).start;
    const plain = plainText(text);
    // «/h1» и пробел ставят блок сразу, без выбора в меню.
    if (slash?.id === row.id && plain[at - 1] === " ") {
      const typed = slashAt(plain, at - 1);
      const command =
        typed &&
        findCommands(typed.query).find(({ keys }) => keys.includes(typed.query.toLowerCase()));
      if (command) return apply({ ...row, text }, { ...typed, end: at }, command);
    }
    const typed = slashAt(plain, at);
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

  function onKeyDown(event: KeyboardEvent<HTMLElement>, row: Row, index: number) {
    const field = event.currentTarget;
    const { start, end } = selectionIn(field);
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && compose) {
      event.preventDefault();
      return compose.onSubmit();
    }
    // Первое Cmd+A выделяет строку, второе — все, как в Notion. В пустой строке — сразу все.
    if (event.code === "KeyA" && (event.metaKey || event.ctrlKey) && !event.altKey) {
      if (start > 0 || end < lengthOf(row.text)) return;
      event.preventDefault();
      return pickAll();
    }
    if (event.key === " " && leaveInline(field)) return event.preventDefault();
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && (key === "z" || key === "y")) {
      event.preventDefault();
      return travel(key === "y" || event.shiftKey ? 1 : -1);
    }
    // Подчёркивания в заметках нет: браузер нарисовал бы его, а сохранить нечем.
    if (key === "u" && (event.metaKey || event.ctrlKey)) {
      return event.preventDefault();
    }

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
      const text = linkify(row.text, start);
      const next = toRow({
        type: CONTINUES.includes(row.type) ? row.type : "text",
        text: sliceInline(text, end),
      });
      patch(row.id, { text: sliceInline(text, 0, start) });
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
      if (!before && compose && rows.length === 1 && !row.text) {
        event.preventDefault();
        return compose.onLeave(true);
      }
      if (!before) return;
      event.preventDefault();
      if (!hasText(before)) return setRows(rows.filter(({ id }) => id !== before.id));
      caret.current = { id: before.id, at: lengthOf(before.text) };
      setRows(
        rows
          .filter(({ id }) => id !== row.id)
          .map((item) =>
            item.id === before.id ? { ...item, text: joinInline(before.text, row.text) } : item,
          ),
      );
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const up = event.key === "ArrowUp";
      const line = parseFloat(getComputedStyle(field).lineHeight);
      const single = field.scrollHeight < line * 2;
      if (!single && (up ? start > 0 : end < lengthOf(row.text))) return;
      if (event.shiftKey) {
        event.preventDefault();
        return pick(row.id, (rows[index + (up ? -1 : 1)] ?? row).id);
      }
      const next = up
        ? rows.slice(0, index).findLast(hasText)
        : rows.slice(index + 1).find(hasText);
      if (!next && up && compose) {
        event.preventDefault();
        return compose.onLeave(false);
      }
      if (!next) return;
      event.preventDefault();
      caret.current = { id: next.id, at: Math.min(start, lengthOf(next.text)) };
      setRows([...rows]);
    }
  }

  function onPaste(event: ClipboardEvent<HTMLElement>, row: Row) {
    const image = [...event.clipboardData.files].find(({ type }) => type.startsWith("image/"));
    if (image) {
      event.preventDefault();
      return void addImage(row.id, image);
    }
    const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
    // Чужое оформление не вставляем, только текст.
    event.preventDefault();
    const { start, end } = selectionIn(event.currentTarget);
    // Адрес поверх выделенного текста становится его ссылкой.
    const href = /^(https?:\/\/|mailto:)\S+$/i.test(text.trim()) ? readLink(text) : null;
    if (href && end > start) return setLink(event.currentTarget, start, end, href);
    if (!text.includes("\n")) return void document.execCommand("insertText", false, text);
    const lines = text.split("\n").map((line) => linkify(line));
    const [first, ...others] = lines;
    const tail = sliceInline(row.text, end);
    const blank = !row.text && row.type === "text";
    const added = others.map((line) => toRow(readBlock(line)));
    const last = added.at(-1)!;
    const at = lengthOf(last.text);
    if (hasText(last)) last.text = joinInline(last.text, tail);
    patch(row.id, blank ? readBlock(first) : { text: sliceInline(row.text, 0, start) + first });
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
      tabIndex={-1}
      onKeyDown={onPickedKey}
      onPointerDown={onSweep}
      onFocus={(event) => {
        if (picked && event.target !== event.currentTarget) setPicked(null);
      }}
      onPaste={(event) => {
        if (!range || event.target !== event.currentTarget) return;
        const text = event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n");
        if (!text) return;
        event.preventDefault();
        replacePicked(readNote(text).map(toRow));
      }}
      onClick={(event) => {
        // Повели мышью по строкам — нажатие в конце не ставит курсор.
        if (swept.current) return void (swept.current = false);
        // Нажатие под текстом ставит курсор в последнюю строку.
        if (event.target !== event.currentTarget) return;
        const last = rows.at(-1)!;
        if (hasText(last)) {
          caret.current = { id: last.id, at: lengthOf(last.text) };
          setRows([...rows]);
        } else {
          const added = toRow({ type: "text", text: "" });
          caret.current = { id: added.id, at: 0 };
          setRows([...rows, added]);
        }
      }}
      className={`-ml-5 flex cursor-text flex-col outline-none md:-ml-8 ${compose ? "" : "min-h-72 flex-1 pb-10"} ${picking ? "select-none" : ""}`}
    >
      {rows.map((row, index) => (
        <div
          key={row.id}
          data-row={row.id}
          aria-selected={range ? index >= range.from && index <= range.to : undefined}
          className={`group/block relative flex items-start pl-5 md:pl-8 ${
            range && index >= range.from && index <= range.to ? "bg-primary/20" : ""
          }`}
        >
          <button
            type="button"
            aria-label={t("Добавить блок")}
            title={t("Добавить блок")}
            onClick={(event) => {
              const box = event.currentTarget.getBoundingClientRect();
              setMenu({ id: row.id, at: { x: box.left, y: box.bottom + 4 } });
            }}
            className="absolute top-1 left-0 grid h-6 w-5 md:left-1 md:w-6 place-items-center rounded-md text-muted opacity-0 transition group-focus-within/block:opacity-100 group-hover/block:opacity-100 hover:bg-foreground/10 hover:text-foreground focus-visible:opacity-100"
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
              aria-label={plainText(row.text) || t("Пункт")}
              onClick={() => patch(row.id, { done: !row.done })}
              className="group/check mt-1.5 mr-2 shrink-0"
            >
              <Check small done={row.done ?? false} />
            </button>
          )}
          {row.type === "line" ? (
            <RemovableBlock label={t("линию")} onRemove={() => remove(row.id)}>
              <hr className="my-3 border-foreground/15" />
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
            <RichLine
              id={row.id}
              text={row.text}
              label={t("Строка заметки")}
              placeholder={
                rows.length === 1 && row.type === "text"
                  ? t("Пиши здесь. / — заголовки, списки, картинки")
                  : (PLACEHOLDER[row.type] ?? t("Заголовок {0}", row.type[1]))
              }
              onText={(text, field) => onChange(row, text, field)}
              onKeyDown={(event) => onKeyDown(event, row, index)}
              onPaste={(event) => onPaste(event, row)}
              onBlur={(field) => {
                setSlash(null);
                const linked = settleLinks(field);
                if (linked !== null) patch(row.id, { text: linked });
                save.current();
              }}
              className={`${rows.length === 1 || row.type !== "text" ? "empty:before:text-muted/60" : "empty:before:text-transparent focus:empty:before:text-muted/60"} ${STYLE[row.type] ?? "leading-6"} ${
                row.type === "check" && row.done ? "text-muted line-through" : ""
              }`}
            />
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
      <FormatBar
        root={root}
        typeOf={(id) => rows.find((row) => row.id === id)?.type}
        onBlock={(id, type) => patch(id, { type, done: type === "check" ? false : undefined })}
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
            onPick={({ type }) =>
              type === "image" ? pickImage(menu.id) : placeMany(menu.id, type)
            }
          />
          {rows.length > 1 && (
            <MenuItem
              selected={false}
              onSelect={() => {
                setMenu(null);
                const index = rows.findIndex(({ id }) => id === menu.id);
                if (range && index >= range.from && index <= range.to) replacePicked([]);
                else remove(menu.id);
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

/**
 * Строка с живым оформлением: жирное видно жирным, а в заметку уходит Markdown. Содержимым
 * владеет браузер, React трогает его, только когда текст поменялся не набором.
 */
function RichLine({
  id,
  text,
  label,
  placeholder,
  className,
  onText,
  onBlur,
  ...events
}: {
  id: string;
  text: string;
  label: string;
  placeholder: string;
  className: string;
  onText: (text: string, field: HTMLElement) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
  onPaste: (event: ClipboardEvent<HTMLElement>) => void;
  onBlur: (field: HTMLElement) => void;
}) {
  const field = useRef<HTMLDivElement>(null);
  const typed = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!field.current || typed.current === text) return;
    typed.current = text;
    renderRich(field.current, text);
  }, [text]);

  function onInput(event: FormEvent<HTMLElement>) {
    const box = event.currentTarget;
    // После удаления последней буквы браузер оставляет пустой перенос, и подсказки не видно.
    if (!box.textContent) box.replaceChildren();
    let next = readRich(box);
    const { isComposing, data, inputType } = event.nativeEvent as InputEvent;
    if (!isComposing) {
      settleMarks(box, next);
      // Дописали адрес и поставили пробел или вставили текст — адреса становятся ссылками.
      const pasted = inputType === "insertText" && (data?.length ?? 0) > 1;
      if (data === " " || pasted) {
        next = settleLinks(box, pasted ? { all: true } : { back: 1 }) ?? next;
      }
    }
    typed.current = next;
    onText(next, box);
  }

  return (
    <div
      ref={field}
      data-block={id}
      data-placeholder={placeholder}
      role="textbox"
      aria-multiline="false"
      aria-label={label}
      contentEditable
      suppressContentEditableWarning
      spellCheck
      onInput={onInput}
      onBlur={(event) => onBlur(event.currentTarget)}
      onDrop={(event) => event.preventDefault()}
      onClick={(event) => {
        // В тексте, который правят, браузер по ссылке не ходит: простое нажатие ставит курсор,
        // и панель показывает адрес, а с Cmd или Ctrl ссылка открывается сразу.
        const link = (event.target as Element).closest("a");
        if (!link) return;
        event.preventDefault();
        if (event.metaKey || event.ctrlKey) window.open(link.href, "_blank", "noopener");
      }}
      {...events}
      className={`min-w-0 flex-1 py-1 break-words whitespace-pre-wrap outline-none empty:before:pointer-events-none empty:before:content-[attr(data-placeholder)] [&_a]:text-primary [&_a]:underline [&_a]:decoration-primary/40 [&_a]:underline-offset-3 [&_code]:rounded-md [&_code]:bg-foreground/8 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] ${className}`}
    />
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
