"use client";

import { t } from "@/lib/i18n";
import type { FormEvent } from "react";

const QUIET =
  "min-h-11 w-full rounded-control border border-dashed border-white/15 bg-background px-4 py-2 text-center outline-none transition-colors placeholder:text-muted/70 hover:border-white/30 focus:border-primary";

/** После добавления поле остаётся под курсором: так быстрее записать несколько подряд. */
export function AddNode({
  label,
  to,
  quiet = false,
  onAdd,
}: {
  label: string;
  /** Куда попадёт блок, если это не видно из подписи. */
  to?: string;
  quiet?: boolean;
  onAdd: (title: string) => void;
}) {
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const title = String(new FormData(form).get("title")).trim();
    if (!title) return;
    onAdd(title);
    form.reset();
  }

  return (
    <form onSubmit={add}>
      <input
        name="title"
        aria-label={t("Добавить: {0}{1}", label.toLowerCase(), to ? `, ${to}` : "")}
        placeholder={`+ ${label}`}
        maxLength={80}
        autoComplete="off"
        enterKeyHint="done"
        className={quiet ? QUIET : "field"}
      />
    </form>
  );
}
