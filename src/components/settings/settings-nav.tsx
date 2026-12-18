"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";

/**
 * Разделы настроек слева. Подсвечен тот, что сейчас читают: последний, чей заголовок уже
 * поднялся в верхнюю треть экрана.
 */
export function SettingsNav({ sections }: { sections: { id: string; title: string }[] }) {
  const [active, setActive] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    const nodes = sections
      .map(({ id }) => document.getElementById(id))
      .filter((node): node is HTMLElement => node !== null);
    const scroller = nodes[0]?.closest(".pane");
    if (!scroller) return;
    const update = () => {
      const line = scroller.getBoundingClientRect().top + window.innerHeight / 3;
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      const passed = nodes.filter((node) => node.getBoundingClientRect().top <= line);
      setActive((atEnd ? nodes.at(-1) : (passed.at(-1) ?? nodes[0]))?.id);
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    return () => scroller.removeEventListener("scroll", update);
  }, [sections]);

  return (
    <nav aria-label={t("Разделы настроек")} className="sticky top-0 hidden lg:block">
      <ul className="flex flex-col gap-0.5">
        {sections.map(({ id, title }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => setActive(id)}
              className={`block rounded-control px-3 py-2 text-sm font-semibold transition-colors ${
                active === id
                  ? "bg-white/7 text-foreground"
                  : "text-muted hover:bg-white/5 hover:text-foreground"
              }`}
            >
              {title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
