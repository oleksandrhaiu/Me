"use client";

import { useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import { useFadeOut } from "./ghost";

/** Модальное окно. Закрывается клавишей Esc и нажатием на фон. Без onClose оно обязательное. */
export function Modal({
  title,
  onClose,
  wide = false,
  children,
}: {
  title: string;
  onClose?: () => void;
  /** Для сеток с картинками: шире обычного окна. */
  wide?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useFadeOut(ref);
  const pressedOutside = useRef(false);
  const isOutside = ({ clientX, clientY }: MouseEvent) => {
    const box = ref.current?.getBoundingClientRect();
    return (
      !!box &&
      (clientX < box.left || clientX > box.right || clientY < box.top || clientY > box.bottom)
    );
  };

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      // Нажать и отпустить нужно на фоне: выделение текста мышью окно не закроет.
      onPointerDown={(event) => {
        pressedOutside.current = event.target === ref.current && isOutside(event);
      }}
      onClick={(event) => {
        if (event.target === ref.current && pressedOutside.current && isOutside(event)) onClose?.();
      }}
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
      // Высокое окно не заходит под часы: на iPhone и iPad полоска под ними размыта.
      className={`top-(--top) m-auto max-h-[calc(100dvh-var(--top)-max(2rem,env(safe-area-inset-bottom)))] w-[calc(100%-2rem)] ${wide ? "max-w-2xl" : "max-w-sm"} rounded-card border border-foreground/10 bg-surface p-6 text-foreground overscroll-contain backdrop:bg-background/85`}
    >
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </dialog>
  );
}
