"use client";

import { t } from "@/lib/i18n";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Icon, ICONS } from "@/components/icon";
import { LightBorder } from "@/components/light-border";
import { MenuAbove } from "@/components/menu";
import { withTask } from "@/lib/rules/optimistic";
import { DIFFICULTIES, type Difficulty } from "@/lib/rules/points";
import { DIFFICULTY, DifficultyMark } from "./difficulty";
import type { Priority } from "@/lib/rules/tasks";
import { NoteEditor } from "./note-editor";
import { DayMenu, DifficultyMenu, PriorityMenu } from "./task-menus";
import type { Schedule } from "./task-options";
import { useToday } from "./today-provider";

/** Недописанное дело переживает переход на другой экран и обратно. */
const DRAFT = "me:task-draft";
const NOTE_DRAFT = "me:task-draft-note";

/** Поле растёт по тексту: длинное дело видно целиком, в несколько строк. */
function fit(field: HTMLTextAreaElement) {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight}px`;
}

/** Плавно раздвигает место. Пока едет в любую сторону, лишнее обрезано, потом видны выпадающие списки. */
function Reveal({ children }: { children: ReactNode }) {
  const [settled, setSettled] = useState(false);
  const present = useIsPresent();
  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1], opacity: { duration: 0.16 } }}
      onAnimationComplete={() => setSettled(true)}
      className={settled && present ? "" : "overflow-hidden"}
    >
      {children}
    </motion.div>
  );
}

/**
 * Строка добавления. Дата, приоритет и сложность выезжают, когда начинаешь писать.
 * Enter сохраняет, и сразу можно писать следующее. Shift+Enter открывает под названием заметку —
 * тот же редактор, что в карточке: списки, пункты, заголовки. Оттуда сохраняет Cmd или Ctrl с Enter.
 */
export function TaskAdd({
  defaultDay,
  listId,
  tags,
  docked = false,
  onOpenChange,
}: {
  defaultDay: string | null;
  listId: string | null;
  tags: string[];
  /** Лист внизу телефона (mobile-add.tsx): раскрыт всегда, выбор очков всплывает над полем. */
  docked?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { state, act } = useToday();
  const [asking, setAsking] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [schedule, setSchedule] = useState<Schedule>({ day: defaultDay });
  const { day } = schedule;
  const [priority, setPriority] = useState<Priority>(0);
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  // Очки выбрали руками — при добавлении больше не спрашиваем.
  const [rated, setRated] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => onOpenChange?.(open), [open, onOpenChange]);
  // Заметка новой задачи: с чем открыть редактор. Набранное лежит в note, перерисовок не нужно.
  const [noting, setNoting] = useState<string | null>(null);
  const note = useRef("");
  function keepNote(value: string) {
    note.current = value;
    if (value) sessionStorage.setItem(NOTE_DRAFT, value);
    else sessionStorage.removeItem(NOTE_DRAFT);
  }

  /** Курсор — в том же нажатии: иначе iPhone уберёт клавиатуру. */
  function openNote() {
    const input = field.current;
    if (!input) return;
    if (noting === null) {
      // Всё, что стоит после курсора, уходит в заметку.
      const rest = input.selectionStart > 0 ? input.value.slice(input.selectionStart).trim() : "";
      if (rest) {
        input.value = input.value.slice(0, input.selectionStart).trimEnd();
        sessionStorage.setItem(DRAFT, input.value);
        fit(input);
      }
      keepNote(rest);
      flushSync(() => {
        setOpen(true);
        setNoting(rest);
      });
    }
    ref.current?.querySelector<HTMLElement>("[data-block]")?.focus({ preventScroll: true });
  }
  function leaveNote(empty: boolean) {
    const input = field.current;
    input?.focus();
    input?.setSelectionRange(input.value.length, input.value.length);
    if (!empty) return;
    keepNote("");
    setNoting(null);
  }

  // Черновик возвращается после загрузки: на сервере его нет, иначе разметка разошлась бы.
  useEffect(() => {
    const draft = sessionStorage.getItem(DRAFT);
    const input = field.current;
    if (draft && input) {
      input.value = draft;
      fit(input);
    }
    const saved = sessionStorage.getItem(NOTE_DRAFT);
    if (!saved) return;
    note.current = saved;
    const frame = requestAnimationFrame(() => setNoting(saved));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!open) return;
    // Не blur: Safari не даёт кнопкам фокус, и панель закрывалась бы до нажатия.
    const onLeave = (event: Event) => {
      const form = ref.current;
      if (!form || form.contains(event.target as Node)) return;
      if (!field.current?.value.trim() && !note.current) setOpen(false);
    };
    document.addEventListener("pointerdown", onLeave);
    document.addEventListener("focusin", onLeave);
    return () => {
      document.removeEventListener("pointerdown", onLeave);
      document.removeEventListener("focusin", onLeave);
    };
  }, [open]);

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Заметка без названия: сначала название.
    if (!field.current?.value.trim()) return field.current?.focus();
    // По настройке сначала спрашиваем, сколько очков стоит дело.
    if (state.prefs.askPoints && state.prefs.pointsMode === "points" && !rated) {
      return setAsking(true);
    }
    save(difficulty);
  }

  function save(points: Difficulty) {
    const form = ref.current;
    const input = field.current;
    const title = input?.value.replace(/\s+/g, " ").trim();
    if (!form || !title) return;
    setAsking(false);
    const task = {
      id: crypto.randomUUID(),
      title,
      difficulty: points,
      priority,
      ...schedule,
      day,
      listId,
      tags,
      ...(note.current && { note: note.current }),
    };
    act("POST", "/api/tasks", task, withTask(task));
    form.reset();
    sessionStorage.removeItem(DRAFT);
    keepNote("");
    setNoting(null);
    if (input) fit(input);
    input?.focus();
    setPriority(0);
    setDifficulty("medium");
    setRated(false);
    setSchedule({ day: defaultDay });
  }

  const options = (
    <div className={`flex items-center ${docked ? "pt-1" : "flex-wrap gap-x-1 pt-2.5"}`}>
      <DayMenu
        value={schedule}
        onChange={(value) => {
          setSchedule(value);
          // Календарь убирал клавиатуру: возвращаем её в том же нажатии.
          if (docked) field.current?.focus({ preventScroll: true });
        }}
      />
      <PriorityMenu value={priority} compact={docked} onChange={setPriority} />
      <DifficultyMenu
        value={difficulty}
        onChange={(value) => {
          setDifficulty(value);
          setRated(true);
        }}
        day={day}
        compact={docked}
      />
      <button
        type="button"
        aria-label={t("Заметка")}
        aria-expanded={noting !== null}
        title={t("Заметка — Shift+Enter")}
        onClick={openNote}
        className={`icon-btn ${noting === null ? "" : "text-primary"}`}
      >
        <Icon path={ICONS.note} className="size-4.5" />
      </button>
      {docked ? (
        <button
          type="submit"
          aria-label={t("Добавить")}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-full bg-primary text-background transition-[opacity,scale] duration-200 active:scale-92 group-has-[textarea:placeholder-shown]/add:opacity-35"
        >
          <Icon path={ICONS.arrowUp} className="size-5 [stroke-width:2.2]" />
        </button>
      ) : (
        <button type="submit" className="btn btn-primary btn-sm ml-auto">
          {t("Добавить")}
        </button>
      )}
    </div>
  );

  return (
    <form
      ref={ref}
      onSubmit={add}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        setOpen(false);
        (event.target as HTMLElement).blur();
      }}
      // На телефоне кнопки не забирают курсор у поля: клавиатура стоит на месте.
      onMouseDown={(event) => {
        if (
          docked &&
          !(event.target as Element).closest("input, select, textarea, [contenteditable]")
        )
          event.preventDefault();
      }}
      data-snow-burst={docked ? undefined : ""}
      className={`group/add relative isolate z-10 rounded-card p-2.5 transition-shadow duration-300 focus-within:shadow-[0_0_1.75rem_-0.75rem] focus-within:shadow-primary/45 ${
        docked ? "" : "snow-cap"
      }`}
    >
      {/* В покое рамка едва видна, при фокусе по ней бежит свет. */}
      <LightBorder
        className="bg-foreground/10"
        light="opacity-0 group-focus-within/add:opacity-100"
      />
      <span
        aria-hidden
        className={`absolute inset-0 -z-10 rounded-[inherit] light:shadow-md light:ring-1 light:shadow-shade/20 light:ring-foreground/10 light:group-focus-within/add:ring-primary/40 ${
          docked ? "bg-raised" : "bg-surface"
        }`}
      />
      <label className="flex items-start gap-2 px-2.5">
        {/* Плюс отдельно от поля: курсор мигает после него, а не поверх. */}
        <Icon
          path={ICONS.plus}
          className="mt-2.5 size-4 shrink-0 text-muted transition-colors group-focus-within/add:text-primary"
        />
        {/* Дело — одна строка текста, но длинное переносится. Enter сохраняет. */}
        <textarea
          ref={field}
          name="title"
          rows={1}
          aria-label={t("Новая задача")}
          placeholder={t("Добавить задачу")}
          maxLength={200}
          autoComplete="off"
          enterKeyHint="done"
          onFocus={() => setOpen(true)}
          onInput={(event) => {
            setOpen(true);
            fit(event.currentTarget);
            sessionStorage.setItem(DRAFT, event.currentTarget.value);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (event.shiftKey) return openNote();
            event.currentTarget.form?.requestSubmit();
          }}
          className="w-full resize-none overflow-hidden bg-transparent py-1.5 caret-primary outline-none"
        />
      </label>
      {noting !== null && (
        <div className="max-h-[40dvh] overflow-y-auto overscroll-contain pr-2.5 pl-[2.125rem] [scrollbar-width:thin]">
          <NoteEditor
            value={noting}
            onSave={keepNote}
            compose={{ onSubmit: () => ref.current?.requestSubmit(), onLeave: leaveNote }}
          />
        </div>
      )}
      {asking && (
        <PointsAsk
          value={difficulty}
          onChange={setDifficulty}
          onPick={save}
          above={docked}
          onCancel={() => {
            setAsking(false);
            field.current?.focus();
          }}
        />
      )}
      {docked ? (
        <MenuAbove value={true}>{options}</MenuAbove>
      ) : (
        <AnimatePresence initial={false}>{open && <Reveal>{options}</Reveal>}</AnimatePresence>
      )}
    </form>
  );
}

/**
 * Сколько очков стоит дело: всплывает при создании, если так выбрано в настройках.
 * Цифра 1–5 выбирает и сразу сохраняет, стрелки меняют выбор, Enter сохраняет, Esc возвращает к тексту.
 */
function PointsAsk({
  value,
  onChange,
  onPick,
  onCancel,
  above = false,
}: {
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  onPick: (value: Difficulty) => void;
  onCancel: () => void;
  above?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <motion.div
      ref={ref}
      role="radiogroup"
      aria-label={t("Сколько очков")}
      tabIndex={-1}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16 }}
      onKeyDown={(event) => {
        // code, а не key: на французской раскладке цифры — с Shift. С Cmd и Ctrl это вкладки браузера.
        const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
        const quick = digit && DIFFICULTIES[Number(digit[1]) - 1];
        if (quick && !event.metaKey && !event.ctrlKey && !event.altKey) {
          event.preventDefault();
          event.stopPropagation();
          if (!event.repeat) onPick(quick);
          return;
        }
        const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
        if (step) {
          event.preventDefault();
          const index = DIFFICULTIES.indexOf(value) + step;
          onChange(DIFFICULTIES[Math.min(DIFFICULTIES.length - 1, Math.max(0, index))]);
        } else if (event.key === "Enter") {
          event.preventDefault();
          onPick(value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          onCancel();
        }
      }}
      className={`absolute inset-x-0 z-20 flex ${above ? "bottom-full mb-2" : "top-full mt-2"} flex-col gap-2 rounded-card border border-foreground/10 bg-raised p-3 shadow-2xl shadow-shade/50 outline-none`}
    >
      <p className="px-1 text-sm font-bold">{t("Сколько очков?")}</p>
      <div className="grid grid-cols-5 gap-1.5">
        {DIFFICULTIES.map((difficulty, index) => (
          <button
            key={difficulty}
            type="button"
            aria-keyshortcuts={String(index + 1)}
            role="radio"
            aria-checked={difficulty === value}
            tabIndex={-1}
            onClick={() => onPick(difficulty)}
            className={`relative flex flex-col items-center gap-1.5 rounded-control py-2.5 text-xs font-semibold transition-colors ${
              difficulty === value
                ? "bg-primary/22 text-foreground ring-1 ring-primary/60"
                : "bg-foreground/4 text-muted hover:bg-foreground/8 hover:text-foreground"
            }`}
          >
            <span
              aria-hidden
              className="absolute top-1 left-2 text-[0.6875rem] font-semibold text-muted pointer-coarse:hidden"
            >
              {index + 1}
            </span>
            <DifficultyMark difficulty={difficulty} />
            {DIFFICULTY[difficulty].label}
          </button>
        ))}
      </div>
      <p className="px-1 text-xs text-muted pointer-coarse:hidden">
        {t("1–5 — сразу сохранить, ← → и Enter — выбрать")}
      </p>
    </motion.div>
  );
}
