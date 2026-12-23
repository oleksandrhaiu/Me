/** Какую часть картинки взять, в её пикселях. */
export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Уменьшает картинку прямо на устройстве. Заодно из неё пропадают скрытые данные
 * камеры, в том числе место съёмки.
 */
export async function resizeImage(
  file: Blob,
  { maxSide, area }: { maxSide: number; area?: Area },
): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("Не получилось открыть картинку. Подойдёт JPEG, PNG или WebP");
  });
  const { width, height } = image;
  const source = area ?? { x: 0, y: 0, width, height };
  const scale = Math.min(1, maxSide / Math.max(source.width, source.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  const context = canvas.getContext("2d")!;
  // Прозрачный фон в JPEG стал бы чёрным.
  context.fillStyle = "#1e1926";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!blob) throw new Error("Не получилось уменьшить картинку");
  return blob;
}

/** Отправляет картинку и возвращает ответ сервера. Ошибка приходит готовым текстом. */
export async function uploadImage<T>(path: string, image: Blob): Promise<T> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": image.type },
    body: image,
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!response) throw new Error("Нужна сеть, попробуй ещё раз");
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error ?? "Картинка не загрузилась");
  return result as T;
}
