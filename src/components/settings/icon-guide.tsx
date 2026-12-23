"use client";

import { useCanInstall, useInstalled } from "@/components/use-installed";
import { t } from "@/lib/i18n";
import { iconHref } from "@/lib/rules/app-icon";
import type { Theme } from "@/lib/rules/appearance";
import { SettingGroup } from "./group";

/** Какой будет иконка на iPhone. Сама она не меняется: телефон берёт её, только когда сайт добавляют. */
export function IconGuide({ theme, accent }: { theme: Theme; accent: string | null }) {
  const installed = useInstalled();
  const canInstall = useCanInstall();
  if (!installed && !canInstall) return null;
  return (
    <SettingGroup>
      <div className="flex items-center gap-4 p-3">
        {/* Картинка уже нужного размера. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={iconHref(theme, accent)}
          alt=""
          className="size-15 shrink-0 rounded-[22%] ring-1 ring-foreground/10"
        />
        <span className="min-w-0">
          <span className="block font-semibold">{t("Иконка в цвет темы")}</span>
          <span className="mt-0.5 block text-sm text-muted">
            {installed
              ? t(
                  "iPhone берёт её, только когда добавляешь Gloria. Чтобы сменить: удали иконку, открой Gloria в Safari и добавь снова. Войти нужно будет заново",
                )
              : t("Такой она станет, когда добавишь Gloria на экран «Домой»")}
          </span>
        </span>
      </div>
    </SettingGroup>
  );
}
