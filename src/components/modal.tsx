"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Модальное окно. Без onClose его нельзя закрыть клавишей Esc. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onClose={() => {
        // Повторный Esc браузер выполняет без спроса: обязательное окно открываем снова.
        if (!ref.current || ref.current.open) return;
        if (onClose) onClose();
        else ref.current.showModal();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card border border-white/10 bg-surface p-6 text-foreground backdrop:bg-background/80 backdrop:backdrop-blur-sm"
    >
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
