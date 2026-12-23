export const MAX_ZOOM = 4;

/** Кадр: во сколько раз приближено и куда сдвинут центр картинки. Сдвиг — в долях стороны рамки. */
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

export const START_CROP: Crop = { zoom: 1, x: 0, y: 0 };

/** Размер картинки в рамках: при zoom 1 её короткая сторона равна рамке. */
export function shownSize({ width, height }: Size, zoom: number): Size {
  const side = Math.min(width, height);
  return { width: (width / side) * zoom, height: (height / side) * zoom };
}

const within = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** Картинка всегда закрывает рамку целиком. */
export function clampCrop({ zoom, x, y }: Crop, size: Size): Crop {
  const fit = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const { width, height } = shownSize(size, fit);
  return { zoom: fit, x: within(x, (width - 1) / 2), y: within(y, (height - 1) / 2) };
}

/** Приближает так, чтобы точка at (от центра рамки) осталась на месте: под курсором или между пальцами. */
export function zoomCrop(crop: Crop, size: Size, zoom: number, at = { x: 0, y: 0 }): Crop {
  const fit = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const by = fit / crop.zoom;
  return clampCrop(
    { zoom: fit, x: at.x - (at.x - crop.x) * by, y: at.y - (at.y - crop.y) * by },
    size,
  );
}

/** Какой квадрат исходной картинки попал в рамку, в её пикселях. */
export function cropArea({ zoom, x, y }: Crop, { width, height }: Size) {
  const side = Math.min(width, height) / zoom;
  return {
    x: width / 2 - x * side - side / 2,
    y: height / 2 - y * side - side / 2,
    width: side,
    height: side,
  };
}
