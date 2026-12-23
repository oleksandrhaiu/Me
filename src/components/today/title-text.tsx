"use client";

import { Icon, ICONS } from "@/components/icon";
import { findLinks, shortLink } from "@/lib/rules/links";

/**
 * Название, где адреса нажимаются и показаны коротко. Строка сама — кнопка, а ссылку внутрь кнопки
 * класть нельзя, поэтому здесь это span: с клавиатуры ту же ссылку открывают в карточке (TitleLinks).
 */
export function TitleText({ title }: { title: string }) {
  const links = findLinks(title);
  if (links.length === 0) return title;
  return (
    <>
      {links.map(({ from, to, href }, index) => (
        <span key={from}>
          {title.slice(links[index - 1]?.to ?? 0, from)}
          <span
            title={href}
            onClick={(event) => {
              event.stopPropagation();
              window.open(href, "_blank", "noopener");
            }}
            className="cursor-pointer text-primary underline decoration-primary/40 underline-offset-3 transition-colors hover:decoration-primary"
          >
            {shortLink(title.slice(from, to))}
          </span>
        </span>
      ))}
      {title.slice(links.at(-1)!.to)}
    </>
  );
}

/** Ссылки из названия под ним: само название — поле ввода, в нём нажать нельзя. */
export function TitleLinks({ title }: { title: string }) {
  const links = findLinks(title);
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-x-4">
      {links.map(({ from, to, href }) => (
        <li key={from} className="min-w-0">
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 py-1.5 text-sm font-semibold text-primary hover:underline pointer-coarse:min-h-11"
          >
            <span className="truncate">{shortLink(title.slice(from, to))}</span>
            <Icon path={ICONS.link} className="size-3.5 shrink-0" />
          </a>
        </li>
      ))}
    </ul>
  );
}
