"use client";

import { t } from "@/lib/i18n";
import { Modal } from "./modal";

/** Вопрос перед тем, что нельзя вернуть. */
export function ConfirmDialog({
  title,
  text,
  action,
  onClose,
  onConfirm,
}: {
  title: string;
  text: string;
  action: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mt-2 text-muted">{text}</p>
      <div className="mt-6 flex gap-3">
        <button type="button" onClick={onClose} className="btn flex-1 py-3">
          {t("Оставить")}
        </button>
        <button type="button" onClick={onConfirm} className="btn flex-1 py-3 text-danger">
          {action}
        </button>
      </div>
    </Modal>
  );
}
