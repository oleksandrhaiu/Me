"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar } from "@/components/account/avatar";
import { Icon, ICONS } from "@/components/icon";
import { setIntroSeen } from "@/components/intro/seen";
import { t } from "@/lib/i18n";
import {
  isSettingsSection,
  SETTINGS_GROUPS,
  sectionHref,
  sectionIcon,
  sectionNote,
  sectionTitle,
  type SettingsSection,
} from "./sections";

/** Открытый раздел: /settings без раздела на компьютере показывает профиль. */
function useOpen(): SettingsSection {
  const id = usePathname().split("/")[2] ?? "";
  return isSettingsSection(id) ? id : "profile";
}

/** «Показать знакомство» в «Помощи». Оно идёт на экране задач, поэтому туда и ведём. */
export function IntroButton() {
  const router = useRouter();
  return (
    <div className="group-card">
      <button
        type="button"
        onClick={() => {
          setIntroSeen(false);
          router.push("/");
        }}
        className="flex min-h-14 w-full items-center gap-3 rounded-row px-3 text-left font-semibold transition-colors hover:bg-foreground/5"
      >
        <Icon path={ICONS.play} className="size-5 text-primary" />
        <span className="flex-1">{t("Показать знакомство")}</span>
        <Icon path={ICONS.next} className="size-4 text-muted" />
      </button>
    </div>
  );
}

const NAV_ROW =
  "flex w-full items-center gap-2.5 rounded-row px-3 py-2 text-left text-sm font-semibold transition-colors";
const NAV_QUIET = "text-muted hover:bg-foreground/5 hover:text-foreground";

/** Разделы слева на компьютере: открыт один, как в настройках macOS. */
export function SettingsNav() {
  const open = useOpen();
  return (
    <nav aria-label={t("Разделы настроек")} className="sticky top-0 hidden flex-col gap-5 lg:flex">
      {SETTINGS_GROUPS.map((ids) => (
        <div key={ids[0]} className="flex flex-col gap-1">
          <ul className="flex flex-col gap-0.5">
            {ids.map((id) => (
              <li key={id}>
                <Link
                  href={sectionHref(id)}
                  prefetch
                  aria-current={open === id ? "page" : undefined}
                  className={`${NAV_ROW} ${open === id ? "bg-foreground/8 text-foreground" : NAV_QUIET}`}
                >
                  <Icon
                    path={sectionIcon(id)}
                    className={`size-4.5 ${open === id ? "text-primary" : ""}`}
                  />
                  {sectionTitle(id)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const LIST_ROW =
  "flex min-h-15 w-full items-center gap-3 rounded-row px-3 py-2 text-left transition-colors active:bg-foreground/8";

function RowText({ title, note }: { title: string; note: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold">{title}</span>
      <span className="block text-sm text-muted">{note}</span>
    </span>
  );
}

/** На телефоне /settings — разделы группами, сверху сам человек. Каждый открывается своей страницей. */
export function SettingsList({ person }: { person: { name: string; photo: string | null } }) {
  return (
    <nav aria-label={t("Разделы настроек")} className="flex flex-col gap-6 lg:hidden">
      {SETTINGS_GROUPS.map((ids) => (
        <div key={ids[0]} className="flex flex-col gap-2">
          <ul className="group-card">
            {ids.map((id) => (
              <li key={id} className="row-line">
                <Link href={sectionHref(id)} prefetch className={LIST_ROW}>
                  {id === "profile" ? (
                    <Avatar person={person} className="size-11 text-lg" />
                  ) : (
                    <Icon path={sectionIcon(id)} className="size-5 text-primary" />
                  )}
                  <RowText
                    title={(id === "profile" && person.name) || sectionTitle(id)}
                    note={sectionNote(id)}
                  />
                  <Icon path={ICONS.next} className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** «Настройки» над списком разделов. На телефоне у открытого раздела заголовок свой (SettingsBack). */
export function SettingsHead() {
  const inside = usePathname() !== "/settings";
  return (
    <p aria-hidden className={`screen-title ${inside ? "max-lg:hidden" : ""}`}>
      {t("Настройки")}
    </p>
  );
}

/** На телефоне над разделом — путь назад к списку. */
export function SettingsBack({ id }: { id: SettingsSection }) {
  return (
    <div className="-my-2 flex items-center gap-1 lg:hidden">
      <Link href="/settings" aria-label={t("Настройки")} className="icon-btn -ml-3 size-11">
        <Icon path={ICONS.back} className="size-5" />
      </Link>
      <p aria-hidden className="screen-title min-w-0 truncate">
        {sectionTitle(id)}
      </p>
    </div>
  );
}
