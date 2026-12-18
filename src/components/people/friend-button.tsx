"use client";

import { t } from "@/lib/i18n";
import { useState } from "react";
import { useToday } from "@/components/today/today-provider";
import type { FriendStatus } from "@/lib/people/types";
import { request } from "./remote";

const LABELS: Record<FriendStatus, string> = {
  get none() {
    return t("Добавить в друзья");
  },
  get received() {
    return t("Принять заявку");
  },
  get sent() {
    return t("Отменить заявку");
  },
  get friends() {
    return t("Убрать из друзей");
  },
};

/** Одна кнопка на все случаи: позвать, принять, отменить или убрать. */
export function FriendButton({
  id,
  status,
  onChange,
}: {
  id: string;
  status: FriendStatus;
  onChange: () => Promise<void>;
}) {
  const { showToast } = useToday();
  const [pending, setPending] = useState(false);
  const adds = status === "none" || status === "received";

  async function change() {
    setPending(true);
    const { error } = await request(adds ? "POST" : "DELETE", `/api/friends/${id}`);
    if (error) showToast({ id: "friend", title: error, tone: "error" });
    else await onChange();
    setPending(false);
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={change}
      className={`btn shrink-0 px-3.5 py-2 text-sm ${adds ? "btn-primary" : ""}`}
    >
      {LABELS[status]}
    </button>
  );
}
