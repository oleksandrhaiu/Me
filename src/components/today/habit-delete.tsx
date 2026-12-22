"use client";

import { ConfirmDialog } from "@/components/confirm";
import { t } from "@/lib/i18n";

/** Удаление привычки насовсем спрашиваем всегда: и в карточке, и в архиве. */
export function HabitDeleteDialog({
  name,
  onClose,
  onDelete,
}: {
  name: string;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <ConfirmDialog
      title={t("Удалить «{0}»?", name)}
      text={t("Привычка исчезнет вместе с отметками и стриком. Очки за прошлые дни останутся.")}
      action={t("Удалить")}
      onClose={onClose}
      onConfirm={onDelete}
    />
  );
}
