"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, ICONS } from "@/components/icon";
import { stateLink } from "@/components/state-choices";
import { ListNav } from "@/components/today/list-nav";
import { useToday } from "@/components/today/today-provider";
import { useCanInstall, useInstalled } from "@/components/use-installed";
import { t } from "@/lib/i18n";
import { isActive, TABS } from "./app-nav";
import { BottomSheet } from "./bottom-sheet";
import { onPressAgain } from "./again";
import { setSheet } from "./browse";
import { isIn, ME_PAGES } from "./me-tabs";
import { NavSetup } from "./nav-setup";
import { NowCards } from "./now-cards";
import { openSearch } from "./search";
import { hasGames } from "@/lib/rules/prefs";

const close = () => setSheet(null);

/**
 * Листы телефона. «Обзор» — только куда перейти: плитками разделы, которых нет в нижнем меню, ниже
 * строками всё о себе. Списки задач — свой лист, его открывает заголовок на экране задач.
 */
export function PhoneSheets() {
  const path = usePathname();
  const { list, setList } = useToday();
  // Второе нажатие на «Задачи» возвращает к «Сегодня».
  useEffect(() => onPressAgain((href) => href === "/" && setList("today")), [setList]);
  // Выбрал раздел или список — лист уходит. В эффекте, а не при отрисовке: закрытие меняет и
  // кнопку в нижнем меню, а чужой компонент во время своей отрисовки трогать нельзя.
  const place = `${path}|${list}`;
  const shownFor = useRef(place);
  useEffect(() => {
    if (shownFor.current === place) return;
    shownFor.current = place;
    close();
  }, [place]);

  return (
    <>
      <BottomSheet id="browse" label={t("Обзор")}>
        <Browse path={path} />
      </BottomSheet>
      <BottomSheet id="tabs" label={t("Нижнее меню")}>
        <NavSetup />
      </BottomSheet>
      <BottomSheet id="lists" label={t("Списки задач")}>
        <Lists path={path} />
      </BottomSheet>
    </>
  );
}

function Row({
  href,
  label,
  icon,
  active,
  replace,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  replace?: boolean;
}) {
  return (
    <li className="row-line">
      <Link
        href={href}
        prefetch
        replace={replace}
        onClick={close}
        aria-current={active ? "page" : undefined}
        className="flex min-h-12 items-center gap-3 rounded-control px-3 font-semibold transition-colors active:bg-foreground/8"
      >
        <Icon path={icon} className={`size-5 ${active ? "text-primary" : "text-muted"}`} />
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </Link>
    </li>
  );
}

function Browse({ path }: { path: string }) {
  const { state } = useToday();
  const canInstall = useCanInstall();
  const installed = useInstalled();
  // Разделы, которые уже стоят в нижнем меню, здесь не повторяем.
  const sections = TABS.filter(
    ({ key }) =>
      key !== "me" &&
      !state.prefs.mobileTabs.includes(key) &&
      (key !== "games" || hasGames(state.prefs.pointsMode)),
  );
  const mood = stateLink(state);

  return (
    <div className="flex flex-col gap-4">
      <NowCards />
      <button
        type="button"
        onClick={openSearch}
        className="flex h-11 items-center gap-2.5 rounded-full bg-tile px-4 text-left text-muted active:bg-foreground/8"
      >
        <Icon path={ICONS.search} className="size-4.5" />
        {t("Поиск")}
      </button>
      {sections.length > 0 && (
        <ul
          className="grid gap-2"
          style={{ gridTemplateColumns: `repeat(${Math.min(3, sections.length)}, 1fr)` }}
        >
          {sections.map(({ key, href, label, icon }) => {
            const active = isActive(href, path);
            return (
              <li key={key}>
                <Link
                  href={href}
                  prefetch
                  replace={installed}
                  onClick={close}
                  aria-current={active ? "page" : undefined}
                  className="card flex h-20 flex-col items-center justify-center gap-1.5 text-sm font-semibold transition active:scale-97"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 24 24"
                    className={`size-6 ${active ? "text-primary" : "text-muted"}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d={icon ?? ""} />
                  </svg>
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <button
        type="button"
        onClick={() => setSheet("tabs")}
        className="-my-2 flex min-h-11 items-center gap-2 self-center rounded-full px-4 text-sm font-semibold text-muted active:bg-foreground/8"
      >
        <Icon path={ICONS.settings} className="size-4.5" />
        {t("Настроить нижнее меню")}
      </button>
      {/* «Я» раскладывается на строки: так их видно сразу, без лишнего шага. */}
      <ul className="group-card">
        {ME_PAGES.map(({ href, label, icon }) => (
          <Row
            key={href}
            href={href}
            label={label}
            icon={icon}
            active={isIn(href, path)}
            replace={installed}
          />
        ))}
      </ul>
      <ul className="group-card">
        <Row href="/state" label={mood.label} icon={mood.icon} active={path === "/state"} />
        {canInstall && (
          <Row
            href="/settings/general"
            label={t("Установить на iPhone")}
            icon={ICONS.phone}
            active={false}
          />
        )}
      </ul>
    </div>
  );
}

function Lists({ path }: { path: string }) {
  const { state } = useToday();
  return (
    <ListNav
      onPick={close}
      foot={
        state.sidebar.show.archive === "never" ? null : (
          <ul className="group-card mt-3">
            <Row
              href="/archive"
              label={t("Корзина")}
              icon={ICONS.trash}
              active={path === "/archive"}
            />
          </ul>
        )
      }
    />
  );
}
