"use client";

import { useEffect, useRef } from "react";

const AUTOSAVE_MS = 800;

/** Текст сохраняется сам: после паузы, при уходе с поля и при закрытии панели. */
export function AutosaveField({
  label,
  value,
  onSave,
  required = false,
  fresh = false,
  ...props
}: {
  label: string;
  value: string;
  onSave: (text: string) => void;
  required?: boolean;
  /** Поле только что созданного: курсор сразу в нём, черновое название выделено. */
  fresh?: boolean;
  placeholder?: string;
  maxLength: number;
  rows: number;
  className: string;
}) {
  const draft = useRef(value);
  const saved = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const save = useRef(() => {});
  useEffect(() => {
    save.current = () => {
      clearTimeout(timer.current);
      const text = draft.current.trim();
      if (text === saved.current || (required && !text)) return;
      saved.current = text;
      onSave(text);
    };
  });
  useEffect(() => () => save.current(), []);

  return (
    <textarea
      {...props}
      aria-label={label}
      defaultValue={value}
      autoFocus={fresh}
      onFocus={fresh ? (event) => event.target.select() : undefined}
      onChange={(event) => {
        draft.current = event.target.value;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => save.current(), AUTOSAVE_MS);
      }}
      onBlur={() => save.current()}
    />
  );
}
