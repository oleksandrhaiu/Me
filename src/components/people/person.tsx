"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/account/avatar";
import { Modal } from "@/components/modal";
import { Screen } from "@/components/shell/screen";
import { useToday } from "@/components/today/today-provider";
import type { Profile } from "@/lib/people/types";
import { Posts } from "./feed";
import { FriendButton } from "./friend-button";
import { Loading } from "./people-page";
import { request, useRemote } from "./remote";

export function PersonScreen({ id, me }: { id: string; me: string }) {
  const { showToast } = useToday();
  const { data: person, error, reload } = useRemote<Profile>(`/api/people/${id}`);
  const [asking, setAsking] = useState(false);

  async function setBlocked(blocked: boolean) {
    setAsking(false);
    const result = await request(blocked ? "POST" : "DELETE", `/api/people/${id}/block`);
    if (result.error) return showToast({ id: "block", title: result.error, tone: "error" });
    await reload();
  }

  return (
    <Screen title={person?.name ?? "Профиль"}>
      <div className="flex max-w-2xl flex-col gap-4">
        {!person && <Loading error={error} />}
        {person && (
          <section aria-label="Профиль" className="flex flex-col gap-5 pb-2">
            <div className="flex items-center gap-4">
              <Avatar person={person} className="size-20 text-4xl" />
              <p className={`min-w-0 flex-1 break-words ${person.bio ? "" : "text-muted"}`}>
                {person.bio ?? "Пока ничего о себе"}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {id === me && (
                <Link href="/settings" className="btn">
                  Изменить
                </Link>
              )}
              {id !== me && person.blocked && (
                <button type="button" onClick={() => void setBlocked(false)} className="btn">
                  Разблокировать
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
                    Заблокировать
                  </button>
                </>
              )}
            </div>
          </section>
        )}
        {person && !person.blocked && <Posts me={me} person={id} />}
      </div>
      {asking && person && (
        <Modal title={`Заблокировать: ${person.name}?`} onClose={() => setAsking(false)}>
          <p className="mt-2 text-muted">
            Вы перестанете видеть записи друг друга и дружить. Блок можно снять.
          </p>
          <div className="mt-6 flex gap-3">
            <button type="button" onClick={() => setAsking(false)} className="btn flex-1 py-3">
              Отмена
            </button>
            <button
              type="button"
              onClick={() => void setBlocked(true)}
              className="btn flex-1 py-3 text-danger"
            >
              Заблокировать
            </button>
          </div>
        </Modal>
      )}
    </Screen>
  );
}
