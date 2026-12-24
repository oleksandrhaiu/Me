"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, ICONS } from "@/components/icon";
import { ListNav } from "@/components/today/list-nav";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import type { Person } from "@/lib/people/types";
import { BottomSheet } from "./bottom-sheet";
import { onPressAgain } from "./again";
import { setSheet } from "./browse";
import { NavSetup } from "./nav-setup";
import { Pult } from "./pult";

const close = () => setSheet(null);

/**
 * Что открывается над нижним меню телефона: «Пульт» со всем, чего в меню нет (pult.tsx), настройка меню
 * и списки задач.
 */
export function PhoneSheets({ person }: { person: Person }) {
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
      <BottomSheet id="browse" label={t("Все разделы")} blur>
        <Pult path={path} person={person} />
      </BottomSheet>
      <BottomSheet id="tabs" label={t("Нижнее меню")}>
        <NavSetup person={person} />
      </BottomSheet>
      <BottomSheet id="lists" label={t("Списки задач")}>
        <Lists path={path} />
      </BottomSheet>
    </>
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
            <li>
              <Link
                href="/archive"
                prefetch
                onClick={close}
                aria-current={path === "/archive" ? "page" : undefined}
                className="flex min-h-12 items-center gap-3 rounded-row px-3 font-semibold transition-colors active:bg-foreground/8"
              >
                <Icon
                  path={ICONS.trash}
                  className={`size-5 ${path === "/archive" ? "text-primary" : "text-muted"}`}
                />
                {t("Корзина")}
              </Link>
            </li>
          </ul>
        )
      }
    />
  );
}
