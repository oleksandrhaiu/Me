"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { GRID_LINE, Plot, PlotTitle, TICK, TONES } from "@/components/chart";
import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { Popover, type Point } from "@/components/popover";
import { formatDuration, formatTime } from "@/components/today/format";
import { useServerNow, useToday } from "@/components/today/today-provider";
import { focusSeconds } from "@/lib/rules/focus";
import {
  DAY_MINUTES,
  DEFAULT_RECORD_MINUTES,
  layOut,
  selectSpan,
  spanAt,
  type Span,
} from "@/lib/rules/timeline";
import type { FocusRecord } from "@/lib/today/types";
import { EntryDialog } from "./entry-dialog";

const HOUR_PX = 64;
const PX = HOUR_PX / 60;
const HOURS = Array.from({ length: 24 }, (_, index) => index);
/** Ниже подпись не помещается. */
const MIN_PX = 20;
const QUICK = [15, 25, 50];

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
  const { state, act } = useToday();
  const now = useServerNow();
  const { records, active } = state.focus;
  const dayStart = Date.parse(state.closesAt) - DAY_MINUTES * 60_000;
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
    if (box) box.scrollTop = first.current * PX - box.clientHeight * 0.65;
  }, []);

  const minuteAt = (event: { clientY: number }) =>
    (event.clientY - (grid.current?.getBoundingClientRect().top ?? 0)) / PX;

  const open = (span: Span | null) => {
    if (span) setEntry({ start: timeAt(span.start), minutes: span.minutes });
  };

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
  const edit = (record: FocusRecord) =>
    setEntry({
      record,
      start: formatTime(record.startedAt, state.timeZone),
      minutes: record.minutes,
    });

  const running = active && focusSeconds(active, now) / 60;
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
      <PlotTitle title="Сегодня">
        <div className="flex items-center gap-1">
          {formatDuration(state.points.focusMinutes)} в фокусе
          <button
            type="button"
            aria-label="Добавить запись"
            title="Добавить запись"
            onClick={() =>
              open(spanAt(current - DEFAULT_RECORD_MINUTES, DEFAULT_RECORD_MINUTES, current))
            }
            className="-mr-2 grid size-9 place-items-center rounded-lg transition-colors hover:bg-white/7 hover:text-foreground"
          >
            <Icon path={ICONS.plus} className="size-4.5" />
          </button>
        </div>
      </PlotTitle>
      <Plot className="max-sm:p-3">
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
                      edit(item);
                    }}
                    onContextMenu={(event) => onMenu(event, item)}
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
              {running !== null && running > 0 && (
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
                className="pointer-events-none absolute inset-x-0 h-px bg-glow before:absolute before:-top-1 before:-left-1 before:size-2.25 before:rounded-full before:bg-glow"
              />
            </div>
          </div>
        </div>
      </Plot>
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
                  act("DELETE", `/api/focus/records/${menu.record!.id}`);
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
          onClose={() => setEntry(null)}
        />
      )}
    </section>
  );
}
