"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";

/** Поле с отправкой: Enter отправляет, Shift+Enter переносит строку. onSend возвращает ошибку. */
export function Composer({
  label,
  maxLength,
  autoFocus = false,
  onSend,
  children,
}: {
  label: string;
  maxLength: number;
  autoFocus?: boolean;
  onSend: (text: string) => Promise<string | null>;
  children?: ReactNode;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value || pending) return;
    setPending(true);
    setError(null);
    const failure = await onSend(value);
    setPending(false);
    setError(failure);
    // Текст остаётся в поле, пока сервер его не принял.
    if (!failure) setText((current) => (current.trim() === value ? "" : current));
  }

  return (
    <form ref={form} onSubmit={send} className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        {children}
        <textarea
          aria-label={label}
          placeholder={label}
          value={text}
          rows={1}
          maxLength={maxLength}
          autoFocus={autoFocus}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // На телефоне Enter — это новая строка: отправить можно кнопкой.
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            if (matchMedia("(pointer: coarse)").matches) return;
            event.preventDefault();
            form.current?.requestSubmit();
          }}
          className="field field-sizing-content max-h-40 min-w-0 flex-1 resize-none"
        />
        <button
          type="submit"
          aria-label="Отправить"
          disabled={!text.trim() || pending}
          className="btn btn-primary grid size-11.5 shrink-0 place-items-center p-0"
        >
          <svg aria-hidden viewBox="0 0 16 16" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
          </svg>
        </button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
