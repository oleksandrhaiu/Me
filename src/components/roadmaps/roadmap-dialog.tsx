"use client";

import { t } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { EmojiPicker } from "@/components/emoji-picker";
import { Modal } from "@/components/modal";

export interface RoadmapName {
  title: string;
  emoji: string | null;
}

/** Название и эмодзи карты: новой или своей. Удалить можно только существующую. */
export function RoadmapDialog({
  map,
  onSave,
  onDelete,
  onClose,
}: {
  map?: RoadmapName;
  /** Возвращает текст ошибки или null. */
  onSave: (map: RoadmapName) => Promise<string | null>;
  onDelete?: () => Promise<string | null>;
  onClose: () => void;
}) {
  const [emoji, setEmoji] = useState(map?.emoji ?? null);
  const [asking, setAsking] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<string | null>) {
    setPending(true);
    const failure = await action();
    setPending(false);
    setError(failure);
    if (failure === null) onClose();
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title")).trim();
    if (title) void run(() => onSave({ title, emoji }));
  }

  const alert = error && (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  );

  if (asking && onDelete) {
    return (
      <Modal
        key="delete"
        title={t("Удалить «{0}»?", map?.title ?? "")}
        onClose={() => setAsking(false)}
      >
        <p className="mt-2 mb-4 text-muted">{t("Карта исчезнет вместе со всеми блоками.")}</p>
        {alert}
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
            {t("Оставить")}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => void run(onDelete)}
            className="btn flex-1 py-3 text-danger"
          >
            {t("Удалить")}
          </button>
        </div>
      </Modal>
    );
  }
  return (
    <Modal key="edit" title={map ? t("Карта") : t("Новая карта")} onClose={onClose}>
      <form onSubmit={save} className="mt-5 flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-control bg-white/7 text-2xl"
          >
            {emoji ?? "🗺️"}
          </span>
          <input
            name="title"
            aria-label={t("Название")}
            placeholder={t("Например, FastAPI")}
            defaultValue={map?.title}
            maxLength={60}
            autoComplete="off"
            autoFocus
            required
            className="field"
          />
        </div>
        <EmojiPicker value={emoji} onChange={setEmoji} />
        {alert}
        <div className="flex gap-3">
          {onDelete && (
            <button type="button" onClick={() => setAsking(true)} className="btn py-3 text-danger">
              {t("Удалить")}
            </button>
          )}
          <button type="submit" disabled={pending} className="btn btn-primary flex-1 py-3">
            {map ? t("Сохранить") : t("Создать")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
