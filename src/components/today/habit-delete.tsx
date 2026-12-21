"use client";

import { Modal } from "@/components/modal";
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
    <Modal title={t("Удалить «{0}»?", name)} onClose={onClose}>
      <p className="mt-2 text-muted">
        {t("Привычка исчезнет вместе с отметками и стриком. Очки за прошлые дни останутся.")}
      </p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onClose} className="btn flex-1 py-3">
          {t("Оставить")}
        </button>
        <button type="button" onClick={onDelete} className="btn flex-1 py-3 text-danger">
          {t("Удалить")}
        </button>
      </div>
    </Modal>
  );
}
