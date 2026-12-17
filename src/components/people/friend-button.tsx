"use client";

import { useState } from "react";
import { useToday } from "@/components/today/today-provider";
import type { FriendStatus } from "@/lib/people/types";
import { request } from "./remote";

const LABELS: Record<FriendStatus, string> = {
  none: "Добавить в друзья",
  received: "Принять заявку",
  sent: "Отменить заявку",
  friends: "Убрать из друзей",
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
