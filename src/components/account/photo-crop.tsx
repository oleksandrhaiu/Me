"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { t } from "@/lib/i18n";
import {
  clampCrop,
  cropArea,
  MAX_ZOOM,
  type Size,
  shownSize,
  START_CROP,
  zoomCrop,
} from "@/lib/rules/crop";

const STEP = 0.04;
const ARROWS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};

/**
 * Кадр для аватарки: фото двигают пальцем или мышью, приближают двумя пальцами, колесом или
 * ползунком. В кругу видно ровно то, что получится.
 */
export function PhotoCrop({
  url,
  onSave,
  onClose,
  onError,
}: {
  url: string;
  onSave: (area: ReturnType<typeof cropArea>) => void;
  onClose: () => void;
  onError: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [size, setSize] = useState<Size | null>(null);
  const [crop, setCrop] = useState(START_CROP);

  /** Точка экрана в долях рамки от её центра. */
  const place = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const box = frame.current!.getBoundingClientRect();
    return {
      x: (clientX - box.left) / box.width - 0.5,
      y: (clientY - box.top) / box.height - 0.5,
    };
  };

  useEffect(() => {
    const box = frame.current;
    if (!box || !size) return;
    // Свой слушатель: из onWheel страницу под окном не остановить.
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const at = place(event);
      const by = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002));
      setCrop((now) => zoomCrop(now, size, now.zoom * by, at));
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => box.removeEventListener("wheel", wheel);
  }, [size]);

  function move(event: PointerEvent) {
    const known = fingers.current;
    if (!size || !known.has(event.pointerId)) return;
    const before = [...known.values()];
    known.set(event.pointerId, place(event));
    const after = [...known.values()];
    const middle = (points: typeof after) => ({
      x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
      y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
    });
    const spread = ([a, b]: typeof after) => (b ? Math.hypot(a.x - b.x, a.y - b.y) : 1);
    const from = middle(before);
    const to = middle(after);
    const by = spread(after) / Math.max(spread(before), 0.01);
    setCrop((now) =>
      zoomCrop(
        clampCrop({ ...now, x: now.x + to.x - from.x, y: now.y + to.y - from.y }, size),
        size,
        now.zoom * by,
        to,
      ),
    );
  }
  const release = ({ pointerId }: PointerEvent) => void fingers.current.delete(pointerId);

  const shown = size && shownSize(size, crop.zoom);
  return (
    <Modal title={t("Фото профиля")} onClose={onClose}>
      <div
        ref={frame}
        role="group"
        tabIndex={0}
        aria-label={t("Кадр: двигай фото пальцем, мышью или стрелками")}
        onPointerDown={(event) => {
          if (event.button !== 0 || fingers.current.size === 2) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          fingers.current.set(event.pointerId, place(event));
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(event) => {
          const by = ARROWS[event.key];
          if (!by || !size) return;
          event.preventDefault();
          setCrop((now) => clampCrop({ ...now, x: now.x + by[0], y: now.y + by[1] }, size));
        }}
        className="relative mt-4 aspect-square w-full cursor-grab touch-none overflow-hidden rounded-control bg-foreground/5 select-none active:cursor-grabbing"
      >
        {/* Картинка с устройства: обрабатывать её серверу незачем. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt=""
          draggable={false}
          onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) =>
            width && height ? setSize({ width, height }) : onError()
          }
          onError={onError}
          className={`absolute max-w-none -translate-1/2 ${shown ? "" : "opacity-0"}`}
          style={
            shown
              ? {
                  left: `${50 + crop.x * 100}%`,
                  top: `${50 + crop.y * 100}%`,
                  width: `${shown.width * 100}%`,
                  height: `${shown.height * 100}%`,
                }
              : undefined
          }
        />
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_100vmax_rgb(0_0_0/0.55)] ring-2 ring-white/70 ring-inset"
        />
      </div>
      <label className="mt-4 flex items-center gap-3 text-muted">
        <Icon path={ICONS.image} className="size-4" />
        <input
          type="range"
          aria-label={t("Приблизить")}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          disabled={!size}
          onChange={(event) => {
            const zoom = Number(event.target.value);
            if (size) setCrop((now) => zoomCrop(now, size, zoom));
          }}
          className="h-11 min-w-0 flex-1 accent-primary"
        />
        <Icon path={ICONS.image} className="size-6" />
      </label>
      <div className="mt-3 flex gap-3">
        <button type="button" onClick={onClose} className="btn flex-1 py-3">
          {t("Отмена")}
        </button>
        <button
          type="button"
          disabled={!size}
          onClick={() => size && onSave(cropArea(crop, size))}
          className="btn btn-primary flex-1 py-3"
        >
          {t("Сохранить")}
        </button>
      </div>
    </Modal>
  );
}
