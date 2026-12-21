"use client";

/**
 * Скрипт, который срабатывает до React, пока браузер читает страницу. В браузере React рисует его
 * обычным текстом: выполнять второй раз не нужно, и предупреждения о теге script нет.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
