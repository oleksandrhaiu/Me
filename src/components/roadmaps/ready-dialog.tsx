"use client";

import { t } from "@/lib/i18n";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { MAX_OUTLINE, readRoadmapSlug } from "@/lib/rules/roadmap-import";

type Body = { source: string } | { title: string; emoji: null; outline: string };

/** Карта из текста с любого сайта или по ссылке на roadmap.sh. */
export function ReadyDialog({
  onImport,
  onClose,
}: {
  /** Возвращает текст ошибки или null. */
  onImport: (body: Body) => Promise<string | null>;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const line = text.trim();
  const source = !/\s/.test(line) && line.includes("roadmap.sh/") ? readRoadmapSlug(line) : null;

  async function load(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title") ?? "").trim();
    if (!source && !(title && line)) return;
    setPending(true);
    const failure = await onImport(source ? { source } : { title, emoji: null, outline: line });
    setPending(false);
    setError(failure);
  }

  return (
    <Modal title={t("Загрузить карту")} onClose={onClose}>
      <form onSubmit={load} className="mt-4 flex flex-col gap-3">
        <textarea
          aria-label={t("Карта текстом или ссылка на roadmap.sh")}
          placeholder={t("Основы\n  - Синтаксис\n  - Типы данных\nФункции\n  - Аргументы")}
          rows={8}
          maxLength={MAX_OUTLINE}
          value={text}
          onChange={(event) => setText(event.target.value)}
          autoFocus
          required
          className="field resize-none"
        />
        <p className="text-sm text-muted">
          {t("Строка — блок, отступ кладёт его внутрь. Или вставь ссылку на roadmap.sh.")}
        </p>
        {!source && (
          <input
            name="title"
            aria-label={t("Название")}
            placeholder={t("Название карты")}
            maxLength={60}
            autoComplete="off"
            required
            className="field"
          />
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className="btn btn-primary py-3">
          {pending ? t("Загружаю…") : t("Создать")}
        </button>
      </form>
    </Modal>
  );
}
