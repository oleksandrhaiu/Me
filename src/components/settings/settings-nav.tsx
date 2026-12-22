"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { SETTINGS_SECTIONS, sectionHref, sectionTitle, type SettingsSection } from "./sections";

/** Открытый раздел: /settings без раздела на компьютере показывает профиль. */
function useOpen(): SettingsSection | null {
  const path = usePathname();
  const id = path.split("/")[2];
  return SETTINGS_SECTIONS.find((item) => item === id) ?? null;
}

/** Разделы слева на компьютере: открыт один, как в настройках macOS. */
export function SettingsNav() {
  const open = useOpen() ?? "profile";
  return (
    <nav aria-label={t("Разделы настроек")} className="sticky top-0 hidden lg:block">
      <ul className="flex flex-col gap-0.5">
        {SETTINGS_SECTIONS.map((id) => (
          <li key={id}>
            <Link
              href={sectionHref(id)}
              prefetch
              aria-current={open === id ? "page" : undefined}
              className={`block rounded-control px-3 py-2 text-sm font-semibold transition-colors ${
                open === id
                  ? "bg-foreground/8 text-foreground"
                  : "text-muted hover:bg-foreground/5 hover:text-foreground"
              }`}
            >
              {sectionTitle(id)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** На телефоне /settings — список разделов, каждый открывается своей страницей. */
export function SettingsList() {
  return (
    <ul className="group-card lg:hidden">
      {SETTINGS_SECTIONS.map((id) => (
        <li key={id} className="row-line">
          <Link
            href={sectionHref(id)}
            prefetch
            className="flex min-h-12 items-center justify-between gap-3 rounded-control px-3 font-semibold"
          >
            {sectionTitle(id)}
            <Icon path={ICONS.next} className="size-4 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** На телефоне над разделом — путь назад к списку. */
export function SettingsBack({ id }: { id: SettingsSection }) {
  return (
    <div className="-my-2 flex items-center gap-1 lg:hidden">
      <Link href="/settings" aria-label={t("Настройки")} className="icon-btn -ml-3 size-11">
        <Icon path={ICONS.back} className="size-5" />
      </Link>
      <p aria-hidden className="section-title">
        {sectionTitle(id)}
      </p>
    </div>
  );
}
