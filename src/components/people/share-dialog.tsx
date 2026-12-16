"use client";

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Avatar } from "@/components/account/avatar";
import { Modal } from "@/components/modal";
import { useToday } from "@/components/today/today-provider";
import type { Chat, Person, Share, ShareRequest } from "@/lib/people/types";
import { reload, request, useRemote } from "./remote";
import { ShareCard } from "./share-card";

const ShareContext = createContext<(item: ShareRequest) => void>(() => {});

/** Открывает окно «Поделиться». До нажатия «Отправить» никто ничего не увидит. */
export const useShare = () => useContext(ShareContext);

export function ShareProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ShareRequest | null>(null);
  return (
    <ShareContext value={setItem}>
      {children}
      {item && <ShareDialog item={item} onClose={() => setItem(null)} />}
    </ShareContext>
  );
}

function ShareDialog({ item, onClose }: { item: ShareRequest; onClose: () => void }) {
  const { showToast } = useToday();
  const [share, setShare] = useState<Share | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toFeed, setToFeed] = useState(true);
  const [peer, setPeer] = useState<Person | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let current = true;
    void request<Share>("POST", "/api/share", item).then((result) => {
      if (!current) return;
      setShare(result.data);
      setError(result.error);
    });
    return () => {
      current = false;
    };
  }, [item]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!toFeed && !peer) return setError("Выбери человека");
    const text = String(new FormData(event.currentTarget).get("text")).trim();
    setPending(true);
    const path = toFeed ? "/api/posts" : `/api/chats/${peer!.id}`;
    const result = await request("POST", path, { id: crypto.randomUUID(), text, share: item });
    setPending(false);
    if (result.error !== null) return setError(result.error);
    void reload(path);
    showToast({ id: "shared", title: "Отправлено", body: toFeed ? "Запись в ленте" : peer!.name });
    onClose();
  }

  return (
    <Modal title="Поделиться" onClose={onClose}>
      <form onSubmit={send} className="mt-5 flex flex-col gap-4">
        {share ? (
          <div className="max-h-60 overflow-y-auto">
            <ShareCard share={share} />
          </div>
        ) : (
          !error && <div aria-hidden className="skeleton h-24 rounded-control" />
        )}
        <div role="group" aria-label="Куда" className="flex gap-1 rounded-control bg-white/5 p-1">
          {[true, false].map((feed) => (
            <button
              key={String(feed)}
              type="button"
              aria-pressed={toFeed === feed}
              onClick={() => setToFeed(feed)}
              className="flex-1 rounded-lg py-2 text-sm font-bold text-muted transition-colors aria-pressed:bg-primary aria-pressed:text-background"
            >
              {feed ? "В ленту" : "Человеку"}
            </button>
          ))}
        </div>
        {!toFeed && <PersonPicker value={peer} onChange={setPeer} />}
        <textarea
          name="text"
          aria-label="Подпись"
          placeholder="Подпись"
          rows={2}
          maxLength={2000}
          className="field field-sizing-content max-h-40 resize-none"
        />
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onClose} className="btn flex-1 py-3">
            Отмена
          </button>
          <button type="submit" disabled={!share || pending} className="btn btn-primary flex-1 py-3">
            {pending ? "Отправляем…" : "Отправить"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Сначала те, с кем уже есть переписка, дальше поиск по имени. */
function PersonPicker({
  value,
  onChange,
}: {
  value: Person | null;
  onChange: (person: Person) => void;
}) {
  const [query, setQuery] = useState("");
  const text = query.trim();
  const chats = useRemote<Chat[]>("/api/chats");
  const found = useRemote<Person[]>(`/api/people?q=${encodeURIComponent(text)}`);
  const recent = text ? [] : (chats.data ?? []).map(({ peer }) => peer);
  const people = recent.length > 0 ? recent : found.data;

  return (
    <div className="flex flex-col gap-2">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Найти человека"
        placeholder="Имя"
        maxLength={40}
        className="field"
      />
      <ul className="h-40 overflow-y-auto overscroll-contain">
        {people?.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              aria-pressed={value?.id === person.id}
              onClick={() => onChange(person)}
              className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors hover:bg-white/5 aria-pressed:bg-primary/25"
            >
              <Avatar person={person} className="size-8" />
              <span className="min-w-0 truncate font-semibold">{person.name}</span>
            </button>
          </li>
        ))}
        {people?.length === 0 && <li className="px-3 py-4 text-sm text-muted">Никого не нашлось</li>}
      </ul>
    </div>
  );
}
