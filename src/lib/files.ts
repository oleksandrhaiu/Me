import { t } from "@/lib/i18n";
import "server-only";
import { RuleError } from "@/lib/rules/error";
import { imageType } from "@/lib/rules/image";
import { noteImages } from "@/lib/rules/note";
import { createAdminClient } from "@/lib/supabase/admin";
import { unwrap } from "@/lib/today/context";

const MAX_IMAGES = 300;
const DAY_MS = 86_400_000;
const PAGE = 1000;

export async function readImage(request: Request, maxBytes: number) {
  const tooBig = new RuleError(t("Картинка слишком большая"), 413);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw tooBig;
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > maxBytes) throw tooBig;
  return { bytes, contentType: imageType(bytes) };
}

type Image = Awaited<ReturnType<typeof readImage>>;

async function upload(bucket: "avatars" | "notes", path: string, { bytes, contentType }: Image) {
  const { error } = await createAdminClient()
    .storage.from(bucket)
    .upload(path, bytes, { contentType, cacheControl: "31536000" });
  if (error) throw error;
}

async function listFiles(bucket: "avatars" | "notes", userId: string) {
  const { data, error } = await createAdminClient()
    .storage.from(bucket)
    .list(userId, { limit: PAGE });
  if (error) throw error;
  return data;
}

async function removeFiles(bucket: "avatars" | "notes", userId: string, names: string[]) {
  if (names.length === 0) return;
  const { error } = await createAdminClient()
    .storage.from(bucket)
    .remove(names.map((name) => `${userId}/${name}`));
  if (error) throw error;
}

/** Новое фото получает новый адрес, поэтому старое не застревает в кэше. null убирает фото. */
export async function setPhoto(userId: string, image: Image | null): Promise<string | null> {
  const name = crypto.randomUUID();
  const photo = image && `${userId}/${name}`;
  if (image && photo) await upload("avatars", photo, image);
  unwrap(await createAdminClient().from("profiles").update({ photo }).eq("user_id", userId));
  const old = (await listFiles("avatars", userId)).filter((file) => file.name !== name);
  await removeFiles(
    "avatars",
    userId,
    old.map((file) => file.name),
  );
  return photo;
}

/** Убирает картинки, которых уже день нет ни в одной заметке. Возвращает, сколько осталось. */
async function sweepImages(userId: string): Promise<number> {
  const files = await listFiles("notes", userId);
  const stale = files.filter(
    ({ created_at }) => Date.now() - Date.parse(created_at ?? "") > DAY_MS,
  );
  if (stale.length === 0) return files.length;
  const used = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const tasks =
      unwrap(
        await createAdminClient()
          .from("focus_tasks")
          .select("note")
          .eq("user_id", userId)
          .like("note", "%](image:%")
          .order("id")
          .range(from, from + PAGE - 1),
      ) ?? [];
    for (const { note } of tasks) for (const id of noteImages(note ?? "")) used.add(id);
    if (tasks.length < PAGE) break;
  }
  const unused = stale.filter(({ name }) => !used.has(name));
  await removeFiles(
    "notes",
    userId,
    unused.map(({ name }) => name),
  );
  return files.length - unused.length;
}

export async function addNoteImage(userId: string, image: Image): Promise<string> {
  if ((await sweepImages(userId)) >= MAX_IMAGES) {
    throw new RuleError(t("В заметках не больше {0} картинок", MAX_IMAGES));
  }
  const id = crypto.randomUUID();
  await upload("notes", `${userId}/${id}`, image);
  return id;
}

/** Картинку из заметки видит только её хозяин: путь начинается с его номера. */
export async function openNoteImage(userId: string, id: string): Promise<Blob> {
  const { data, error } = await createAdminClient()
    .storage.from("notes")
    .download(`${userId}/${id}`);
  if (error) throw new RuleError(t("Картинки уже нет"), 404);
  return data;
}

/** Файлы база сама не удаляет, поэтому перед удалением аккаунта стираем их отдельно. */
export async function deleteFiles(userId: string) {
  for (const bucket of ["avatars", "notes"] as const) {
    const files = await listFiles(bucket, userId);
    await removeFiles(
      bucket,
      userId,
      files.map(({ name }) => name),
    );
  }
}
