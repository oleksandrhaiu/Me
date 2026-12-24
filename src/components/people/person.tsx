"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { Modal } from "@/components/modal";
import { MeHead } from "@/components/shell/me-tabs";
import { BackHead, Screen } from "@/components/shell/screen";
import { useToday } from "@/components/today/today-provider";
import type { Profile } from "@/lib/people/types";
import type { Activity } from "@/lib/rules/activity";
import { ActivityCard } from "./activity";
import { fireOf, FireRing } from "./fire";
import { FriendButton } from "./friend-button";
import { Loading } from "./people-page";
import { request, useRemote } from "./remote";

export function PersonScreen({ id, me }: { id: string; me: string }) {
  const { showToast } = useToday();
  const {
    data: person,
    error,
    reload,
  } = useRemote<Profile & { activity: Activity | null }>(`/api/people/${id}`);
  const title = person?.name ?? t("Профиль");
  const [asking, setAsking] = useState(false);

  async function setBlocked(blocked: boolean) {
    setAsking(false);
    const result = await request(blocked ? "POST" : "DELETE", `/api/people/${id}/block`);
    if (result.error) return showToast({ id: "block", title: result.error, tone: "error" });
    await reload();
  }

  return (
    <Screen
      title={title}
      narrow
      head={
        id === me ? (
          <MeHead title={t("Профиль")} />
        ) : (
          <BackHead href="/people" to={t("К друзьям")} title={title} />
        )
      }
    >
      <div className="flex flex-col gap-4">
        {!person && <Loading error={error} />}
        {person && (
          <section aria-label={t("Профиль")} className="flex flex-col gap-5 pb-2">
            <div className="flex items-center gap-4">
              <FireRing
                fire={
                  person.activity &&
                  fireOf({
                    active: person.activity.active,
                    streak: Math.max(person.activity.tasks ?? 0, person.activity.habits ?? 0),
                  })
                }
              >
                <Avatar person={person} className="size-20 text-4xl" />
              </FireRing>
              <div className="min-w-0 flex-1 break-words">
                {/* У чужого профиля имя уже стоит заголовком. */}
                {id === me && <p className="text-xl font-bold">{person.name}</p>}
                <p className={person.bio ? "" : "text-muted"}>
                  {person.bio ?? t("Пока ничего о себе")}
                </p>
              </div>
            </div>
            {person.activity && <ActivityCard activity={person.activity} />}
            <div className="flex flex-wrap gap-2">
              {id === me && (
                <>
                  <Link href="/settings/profile" className="btn">
                    {t("Изменить")}
                  </Link>
                  <Link href="/settings/privacy" className="btn">
                    {t("Приватность")}
                  </Link>
                </>
              )}
              {id !== me && person.blocked && (
                <button type="button" onClick={() => void setBlocked(false)} className="btn">
                  {t("Разблокировать")}
                </button>
              )}
              {id !== me && !person.blocked && (
                <>
                  <FriendButton id={id} status={person.friend} onChange={reload} />
                  <button
                    type="button"
                    onClick={() => setAsking(true)}
                    className="rounded-lg px-3 py-2 text-sm font-bold text-muted transition-colors hover:text-danger"
                  >
                    {t("Заблокировать")}
                  </button>
                </>
              )}
            </div>
          </section>
        )}
      </div>
      {asking && person && (
        <Modal title={t("Заблокировать: {0}?", person.name)} onClose={() => setAsking(false)}>
          <p className="mt-2 text-muted">
            {t("Вы перестанете видеть друг друга и дружить. Блок можно снять.")}
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
              {t("Отмена")}
            </button>
            <button
              type="button"
              onClick={() => void setBlocked(true)}
              className="btn flex-1 py-3 text-danger"
            >
              {t("Заблокировать")}
            </button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
