"use client";

import { Icon, ICONS } from "@/components/icon";
import { useCanInstall } from "@/components/use-installed";
import { t } from "@/lib/i18n";

/**
 * Как поставить Gloria на iPhone. Кнопки установки у Safari нет, поставить может только сам
 * человек, поэтому здесь шаги. Открыли с иконки или не на iPhone — ничего не видно.
 */
export function InstallGuide({ folded = false }: { folded?: boolean }) {
  if (!useCanInstall()) return null;
  const steps = [
    {
      icon: ICONS.share,
      text: t("Открой в Safari и нажми «Поделиться». Кнопки нет — она под «⋯»"),
    },
    { icon: ICONS.plus, text: t("Выбери «На экран „Домой“»") },
    { icon: ICONS.check, text: t("Нажми «Добавить» и открой Gloria с иконки") },
  ];
  const list = (
    <ol className="group-card">
      {steps.map(({ icon, text }) => (
        <li key={text} className="row-line flex min-h-12 items-center gap-3 px-3 py-2">
          <Icon path={icon} className="size-5 text-primary" />
          <span className="min-w-0 flex-1">{text}</span>
        </li>
      ))}
    </ol>
  );
  if (folded) {
    return (
      <details>
        <summary className="group-title fold min-h-11 justify-center">
          {t("Установить на iPhone")}
        </summary>
        <div className="mt-2">{list}</div>
      </details>
    );
  }
  return (
    <section aria-label={t("Установить на iPhone")} className="flex flex-col gap-2">
      <h3 className="group-title px-4">{t("Установить на iPhone")}</h3>
      {list}
    </section>
  );
}
