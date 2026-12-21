"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { Modal } from "@/components/modal";
import { reload, request, useRemote } from "@/components/people/remote";
import { t } from "@/lib/i18n";
import type { Friend, Partner, Together } from "@/lib/people/types";
import type { TodayHabit } from "@/lib/today/types";
import { useToday } from "./today-provider";

export const TOGETHER = "/api/habits/together";

/** Совместные привычки: раз в минуту видно, кто из друзей уже отметил. */
export const useTogether = () => useRemote<Together>(TOGETHER, 60_000);

/** Друзья в строке привычки. Кто отметил сегодня — в зелёном кольце. */
/** small — в тихой строке под названием: лица мельче и рядом имя, с кем делаешь. */
export function PartnerFaces({
  partners,
  small = false,
}: {
  partners: Partner[];
  small?: boolean;
}) {
  const label = partners
    .map(({ name, done }) => (done ? t("{0}: отмечено", name) : t("{0}: ещё нет", name)))
    .join(", ");
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="flex shrink-0 items-center gap-1.5"
    >
      <span className="flex -space-x-1.5">
        {partners.slice(0, 3).map((partner) => (
          <Avatar
            key={partner.id}
            person={partner}
            className={`${small ? "size-4 text-[0.55rem] ring-1" : "size-6 text-xs ring-2"} ${partner.done ? "ring-success" : "opacity-55 ring-background"}`}
          />
        ))}
        {partners.length > 3 && (
          <span
            className={`grid place-items-center rounded-full bg-raised font-bold ring-background ${small ? "size-4 text-[0.5rem] ring-1" : "size-6 text-[0.65rem] ring-2"}`}
          >
            +{partners.length - 3}
          </span>
        )}
      </span>
      {small && (
        <span className="max-w-32 truncate md:max-w-56">
          {partners.length === 1 ? t("вместе с {0}", partners[0].name) : t("с друзьями")}
        </span>
      )}
    </span>
  );
}

/** Кто зовёт в свою привычку. Согласие добавляет такую же в список. */
export function HabitInvites({ together }: { together: Together }) {
  const { refresh, showToast } = useToday();
  const [pending, setPending] = useState<string | null>(null);

  async function answer(habitId: string, accept: boolean) {
    setPending(habitId);
    const { error } = await request("POST", TOGETHER, {
      habitId,
      accept,
      id: crypto.randomUUID(),
    });
    if (error) showToast({ id: "together", title: error, tone: "error" });
    await Promise.all([reload(TOGETHER), accept && refresh()]);
    setPending(null);
  }

  return together.invites.map(({ habitId, habit, from }) => (
    <li key={habitId} className="row-line flex items-center gap-3 py-2.5 pr-1 pl-3.5">
      <Avatar person={from} className="size-8 text-sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{habit}</span>
        <span className="block truncate text-sm text-muted">
          {t("{0} зовёт делать вместе", from.name)}
        </span>
      </span>
      <button
        type="button"
        disabled={pending === habitId}
        onClick={() => void answer(habitId, true)}
        className="btn btn-primary px-3 py-2 text-sm"
      >
        {t("Вместе")}
      </button>
      <button
        type="button"
        disabled={pending === habitId}
        onClick={() => void answer(habitId, false)}
        className="min-h-11 rounded-lg px-3 text-sm font-bold text-muted transition-colors hover:text-foreground"
      >
        {t("Нет")}
      </button>
    </li>
  ));
}

/** Позвать друзей в привычку или делать её дальше одному. */
export function TogetherDialog({
  habit,
  together,
  onClose,
}: {
  habit: TodayHabit;
  together: Together;
  onClose: () => void;
}) {
  const { showToast } = useToday();
  const friends = useRemote<{ people: Friend[] }>("/api/friends");
  const [pending, setPending] = useState<string | null>(null);
  const list = (friends.data?.people ?? []).filter(({ friend }) => friend === "friends");
  const partners = new Set((together.partners[habit.id] ?? []).map(({ id }) => id));
  const waiting = new Set(together.waiting[habit.id] ?? []);
  const shared = together.shared.includes(habit.id);

  async function call(method: "POST" | "DELETE", friend?: string) {
    setPending(friend ?? "all");
    const { error } = await request(method, `/api/habits/${habit.id}/together`, { friend });
    if (error) showToast({ id: "together", title: error, tone: "error" });
    await reload(TOGETHER);
    setPending(null);
    if (method === "DELETE" && !error) onClose();
  }

  return (
    <Modal title={t("Вместе: {0}", habit.name)} onClose={onClose}>
      <p className="mt-2 text-muted">
        {t("Друзья увидят название привычки и отметку за день. Очки у каждого свои.")}
      </p>
      {!friends.data && <p className="py-6 text-center text-muted">{friends.error ?? "…"}</p>}
      {friends.data && list.length === 0 && (
        <p className="py-6 text-center text-muted">
          {t("Сначала добавь друзей.")}{" "}
          <Link
            href="/people"
            className="font-bold text-foreground underline-offset-4 hover:underline"
          >
            {t("К друзьям")}
          </Link>
        </p>
      )}
      <ul className="mt-4 max-h-80 overflow-y-auto overscroll-contain">
        {list.map((friend) => (
          <li key={friend.id} className="row-line flex items-center gap-3 py-2">
            <Avatar person={friend} className="size-10 text-lg" />
            <span className="min-w-0 flex-1 truncate font-semibold">{friend.name}</span>
            {partners.has(friend.id) ? (
              <span className="px-3 text-sm text-success">{t("Уже вместе")}</span>
            ) : waiting.has(friend.id) ? (
              <span className="px-3 text-sm text-muted">{t("Ждём ответа")}</span>
            ) : (
              <button
                type="button"
                disabled={pending !== null}
                onClick={() => void call("POST", friend.id)}
                className="btn px-3 py-2 text-sm"
              >
                {t("Позвать")}
              </button>
            )}
          </li>
        ))}
      </ul>
      {shared && (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => void call("DELETE")}
          className="mt-5 min-h-11 rounded-lg px-1 text-sm font-bold text-muted transition-colors hover:text-danger"
        >
          {t("Делать дальше одному")}
        </button>
      )}
    </Modal>
  );
}
