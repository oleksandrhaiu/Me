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

/** Знакомство показывается на экране задач, поэтому туда и ведём. */
function useIntro() {
  const router = useRouter();
  return () => {
    setIntroSeen(false);
    router.push("/");
  };
}

const NAV_ROW =
  "flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-sm font-semibold transition-colors";
const NAV_QUIET = "text-muted hover:bg-foreground/5 hover:text-foreground";

/** Разделы слева на компьютере: открыт один, как в настройках macOS. */
export function SettingsNav() {
  const open = useOpen();
  const showIntro = useIntro();
  return (
    <nav aria-label={t("Разделы настроек")} className="sticky top-0 hidden flex-col gap-5 lg:flex">
      {SETTINGS_GROUPS.map(({ title, ids }) => (
        <div key={ids[0]} className="flex flex-col gap-1">
          {title && <p className="group-title px-3">{title()}</p>}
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
            {ids.includes("guide") && (
              <li>
                <button type="button" onClick={showIntro} className={`${NAV_ROW} ${NAV_QUIET}`}>
                  <Icon path={ICONS.play} className="size-4.5" />
                  {t("Показать знакомство")}
                </button>
              </li>
            )}
          </ul>
        </div>
      ))}
    </nav>
  );
}

const LIST_ROW =
  "flex min-h-15 w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors active:bg-foreground/8";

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
  const showIntro = useIntro();
  return (
    <nav aria-label={t("Разделы настроек")} className="flex flex-col gap-6 lg:hidden">
      {SETTINGS_GROUPS.map(({ title, ids }) => (
        <div key={ids[0]} className="flex flex-col gap-2">
          {title && <h2 className="group-title px-4">{title()}</h2>}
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
            {ids.includes("guide") && (
              <li className="row-line">
                <button type="button" onClick={showIntro} className={LIST_ROW}>
                  <Icon path={ICONS.play} className="size-5 text-primary" />
                  <RowText
                    title={t("Показать знакомство")}
                    note={t("Главное за несколько коротких шагов")}
                  />
                </button>
              </li>
            )}
          </ul>
        </div>
      ))}
    </nav>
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
