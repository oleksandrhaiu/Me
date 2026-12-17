"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GRID_LINE, PlotTitle, TICK, TONES } from "@/components/chart";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { useRemote } from "@/components/people/remote";
import { formatDuration, formatShortDay, formatTime } from "@/components/today/format";
import { useAction, useServerNow, useToday } from "@/components/today/today-provider";
import { focusSeconds } from "@/lib/rules/focus";
import {
  DAY_MINUTES,
  DEFAULT_RECORD_MINUTES,
  RECORD_DAYS,
  SNAP_MINUTES,
  layOut,
  selectSpan,
  spanAt,
  type Span,
} from "@/lib/rules/timeline";
import type { DayDetails } from "@/lib/progress/types";
import { addDays } from "@/lib/rules/time";
import type { FocusRecord } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const HOUR_PX = 64;
const PX = HOUR_PX / 60;
const HOURS = Array.from({ length: 24 }, (_, index) => index);
/** Ниже подпись не помещается. */
const MIN_PX = 20;
const QUICK = [15, 25, 50];
/** Куда прокрутить прошлый день: 14 часов от его начала. */
const EVENING = 14 * 60;
const ICON_BUTTON =
  "grid size-9 place-items-center rounded-lg transition-colors enabled:hover:bg-white/7 enabled:hover:text-foreground disabled:opacity-30";

const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86_400_000;

interface Entry {
  record?: FocusRecord;
  start: string;
  minutes: number;
}

/**
 * День на шкале времени. Выделил мышью — добавил запись, нажал на запись — изменил,
 * правая кнопка открывает меню. Клавиатуре доступна кнопка «+».
 */
export function Timeline() {
  const { state, act, showToast } = useToday();
  const { run } = useAction();
  const now = useServerNow();
  const { active } = state.focus;
  const [day, setDay] = useState(state.dayDate);
  const isToday = day >= state.dayDate;
  // Сегодня заранее загружает вчера: сразу после начала дня нужно именно оно.
  const path = `/api/day/${isToday ? addDays(state.dayDate, -1) : day}`;
  const past = useRemote<DayDetails>(path);
  const records = isToday ? state.focus.records : (past.data?.records ?? []);
  const todayStart = Date.parse(state.closesAt) - DAY_MINUTES * 60_000;
  const dayStart =
    isToday || !past.data
      ? todayStart - (isToday ? 0 : daysBetween(day, state.dayDate) * DAY_MINUTES * 60_000)
      : Date.parse(past.data.startsAt);
  const minuteOf = (iso: string) => (Date.parse(iso) - dayStart) / 60_000;
  const timeAt = (minutes: number) =>
    formatTime(new Date(dayStart + minutes * 60_000).toISOString(), state.timeZone);
  const current = Math.min(DAY_MINUTES, (now - dayStart) / 60_000);

  const pane = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [menu, setMenu] = useState<{ at: Point; record?: FocusRecord; minute: number } | null>(
    null,
  );

  const first = useRef(current);
  useEffect(() => {
    const box = pane.current;
    if (box) box.scrollTop = (isToday ? first.current : EVENING) * PX - box.clientHeight * 0.65;
  }, [isToday]);

  const minuteAt = (event: { clientY: number }) =>
    (event.clientY - (grid.current?.getBoundingClientRect().top ?? 0)) / PX;

  /** Без места для записи шкала не молчит, а говорит почему. */
  const open = (span: Span | null) => {
    if (span) return setEntry({ start: timeAt(span.start), minutes: span.minutes });
    showToast({
      id: "timeline",
      title: "Это время ещё не наступило",
      body: `День начался в ${timeAt(0)}. Вчерашний открывается стрелкой`,
    });
  };
  const addLast = () => {
    const minutes = Math.min(
      DEFAULT_RECORD_MINUTES,
      Math.floor(current / SNAP_MINUTES) * SNAP_MINUTES,
    );
    open(minutes > 0 ? spanAt(current - minutes, minutes, current) : null);
  };
  const reloadPast = () => void (isToday || past.reload());

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    // Палец прокручивает шкалу, ему хватает нажатия.
    if (event.button !== 0 || event.pointerType === "touch") return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = minuteAt(event);
    setDrag({ from: at, to: at });
  }

  function onPointerUp() {
    if (!drag) return;
    setDrag(null);
    open(
      selectSpan(drag.from, drag.to, current) ?? spanAt(drag.from, DEFAULT_RECORD_MINUTES, current),
    );
  }

  const onMenu = (event: MouseEvent, record?: FocusRecord) => {
    event.preventDefault();
    event.stopPropagation();
    setDrag(null);
    setMenu({ at: { x: event.clientX, y: event.clientY }, record, minute: minuteAt(event) });
  };
  // Время таймера в закрытом дне уже дало очки, его не меняем.
  const locked = (item: FocusRecord) => !isToday && !item.manual;
  const edit = (record: FocusRecord) =>
    setEntry({
      record,
      start: formatTime(record.startedAt, state.timeZone),
      minutes: record.minutes,
    });

  const running = isToday && active && focusSeconds(active, now) / 60;
  const placed = layOut(
    records.map((record) => ({
      record,
      start: minuteOf(record.startedAt),
      minutes: record.minutes,
    })),
  );
  const selected = drag && selectSpan(drag.from, drag.to, current);
  const record = entry?.record;

  return (
    <section aria-label="День на шкале" className="flex min-h-0 flex-col gap-3">
      <PlotTitle title={isToday ? "Сегодня" : formatShortDay(day, state.dayDate)}>
        <div className="flex items-center gap-0.5">
          <span className="mr-1.5 tabular-nums">
            {formatDuration(
              isToday
                ? state.points.focusMinutes
                : records.reduce((sum, { minutes }) => sum + minutes, 0),
            )}
          </span>
          <button
            type="button"
            aria-label="Предыдущий день"
            disabled={day <= addDays(state.dayDate, -RECORD_DAYS)}
            onClick={() => setDay(addDays(isToday ? state.dayDate : day, -1))}
            className={ICON_BUTTON}
          >
            <Icon path={ICONS.back} className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Следующий день"
            disabled={isToday}
            onClick={() => setDay(addDays(day, 1))}
            className={ICON_BUTTON}
          >
            <Icon path={ICONS.next} className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Добавить запись"
            title="Добавить запись"
            onClick={addLast}
            className={`${ICON_BUTTON} -mr-2`}
          >
            <Icon path={ICONS.plus} className="size-4.5" />
          </button>
        </div>
      </PlotTitle>
      <div className="rounded-card bg-rail/60 p-4 max-sm:p-3">
        <div
          ref={pane}
          className="relative h-104 overflow-y-auto overscroll-contain [mask-image:linear-gradient(transparent,#000_0.75rem,#000_calc(100%-0.75rem),transparent)] [scrollbar-width:none] lg:h-[calc(100dvh-15rem)]"
        >
          <div className="relative my-3 flex" style={{ height: HOUR_PX * 24 }}>
            <div aria-hidden className="relative w-12.5 shrink-0">
              {HOURS.map((hour) => (
                <span
                  key={hour}
                  style={{ top: hour * HOUR_PX }}
                  className={`absolute right-2.5 -translate-y-1/2 ${TICK}`}
                >
                  {timeAt(hour * 60)}
                </span>
              ))}
            </div>
            <div
              ref={grid}
              data-testid="timeline"
              onPointerDown={onPointerDown}
              onPointerMove={(event) => drag && setDrag({ ...drag, to: minuteAt(event) })}
              onPointerUp={onPointerUp}
              onPointerCancel={() => setDrag(null)}
              onClick={(event) => {
                // Мышь уже сработала при отпускании, сюда доходит только касание.
                if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== "touch") return;
                open(spanAt(minuteAt(event), DEFAULT_RECORD_MINUTES, current));
              }}
              onContextMenu={(event) => onMenu(event)}
              style={{
                backgroundImage: `repeating-linear-gradient(to bottom, ${GRID_LINE} 0 1px, transparent 1px ${HOUR_PX}px)`,
              }}
              className="relative flex-1 cursor-crosshair select-none"
            >
              {/* Будущее записать нельзя, оно приглушено. */}
              <div
                aria-hidden
                style={{ top: current * PX }}
                className="pointer-events-none absolute inset-x-0 bottom-0 cursor-default bg-rail/60"
              />
              {placed.map(({ record: item, start, minutes, lane, lanes }) => {
                const height = Math.max(MIN_PX, minutes * PX - 2);
                const range = `${timeAt(start)} – ${timeAt(start + minutes)}`;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.title ?? "Без задачи"}, ${range}${item.manual ? ", вручную" : ""}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (!locked(item)) edit(item);
                    }}
                    onContextMenu={(event) =>
                      locked(item) ? event.preventDefault() : onMenu(event, item)
                    }
                    style={{
                      top: start * PX + 1,
                      height,
                      left: `${(lane / lanes) * 100}%`,
                      width: `calc(${100 / lanes}% - 2px)`,
                    }}
                    className={`absolute flex cursor-pointer gap-x-2 overflow-hidden rounded-lg px-2.5 text-left text-sm transition-[filter] hover:brightness-125 ${
                      height < 40 ? "items-center" : "flex-col pt-1.5"
                    } ${item.manual ? TONES.muted : TONES.primary}`}
                  >
                    <span className="max-w-full truncate leading-tight font-semibold">
                      {item.title ?? "Без задачи"}
                    </span>
                    <span className="shrink-0 text-xs leading-tight text-foreground/70 tabular-nums">
                      {height < 40 ? formatDuration(minutes) : range}
                    </span>
                  </button>
                );
              })}
              {running && running > 0 && (
                <div
                  aria-hidden
                  style={{ top: (current - running) * PX, height: Math.max(3, running * PX) }}
                  className="pointer-events-none absolute inset-x-0 rounded-lg bg-glow/30"
                />
              )}
              {selected && (
                <div
                  aria-hidden
                  style={{ top: selected.start * PX, height: selected.minutes * PX }}
                  className="pointer-events-none absolute inset-x-0 overflow-hidden rounded-lg bg-primary/45 px-2.5 text-xs leading-5 font-bold tabular-nums ring-1 ring-primary"
                >
                  {timeAt(selected.start)} – {timeAt(selected.start + selected.minutes)}
                  {" · "}
                  {formatDuration(selected.minutes)}
                </div>
              )}
              <div
                aria-hidden
                style={{ top: current * PX }}
                hidden={!isToday}
                className="pointer-events-none absolute inset-x-0 h-px bg-glow before:absolute before:-top-1 before:-left-1 before:size-2.25 before:rounded-full before:bg-glow"
              />
            </div>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted">
        <span className="hidden pointer-fine:inline">
          Выдели мышью отрезок, чтобы записать его самому.{" "}
        </span>
        <span className="pointer-fine:hidden">Нажми на шкалу, чтобы записать время самому. </span>
        Такие записи без очков
      </p>

      {menu && (
        <Popover label="Запись" at={menu.at} onClose={() => setMenu(null)}>
          {menu.record ? (
            <>
              <MenuItem
                selected={false}
                onSelect={() => {
                  edit(menu.record!);
                  setMenu(null);
                }}
              >
                <Icon path={ICONS.edit} className="size-4.5 text-muted" />
                Изменить
              </MenuItem>
              <MenuItem
                selected={false}
                onSelect={() => {
                  const url = `/api/focus/records/${menu.record!.id}`;
                  if (isToday) act("DELETE", url);
                  else void run("DELETE", url).then(reloadPast);
                  setMenu(null);
                }}
              >
                <Icon path={ICONS.trash} className="size-4.5 text-danger" />
                <span className="text-danger">Удалить</span>
              </MenuItem>
            </>
          ) : menu.minute < current ? (
            <>
              <p className="px-3 pt-1.5 pb-1 text-xs font-bold text-muted">
                Записать с {timeAt(Math.round(menu.minute / 5) * 5)}
              </p>
              {QUICK.map((minutes) => (
                <MenuItem
                  key={minutes}
                  selected={false}
                  disabled={!spanAt(menu.minute, minutes, current)}
                  onSelect={() => {
                    open(spanAt(menu.minute, minutes, current));
                    setMenu(null);
                  }}
                >
                  {formatDuration(minutes)}
                </MenuItem>
              ))}
            </>
          ) : (
            <p className="px-3 py-2 text-sm text-muted">Это время ещё не прошло</p>
          )}
        </Popover>
      )}
      {entry && (
        <EntryDialog
          title={record ? "Запись" : "Новая запись"}
          path="/api/focus/records"
          entry={{ title: record?.title ?? "", minutes: entry.minutes }}
          id={record?.id}
          // Когда шёл таймер, известно точно, это время не правится.
          start={record && !record.manual ? undefined : entry.start}
          hint={
            record && !record.manual
              ? "Время таймера можно только уменьшить"
              : "Останется в истории, но очков не даст"
          }
          day={isToday ? undefined : day}
          onSaved={reloadPast}
          onClose={() => setEntry(null)}
        />
      )}
    </section>
  );
}
