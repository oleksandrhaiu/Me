"use client";

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Modal } from "@/components/modal";
import { useToday } from "@/components/today/today-provider";
import type { Share, ShareRequest } from "@/lib/people/types";
import { reload, request } from "./remote";
import { ShareCard } from "./share-card";

const ShareContext = createContext<(item: ShareRequest) => void>(() => {});

/** Открывает окно «Поделиться». До нажатия «Опубликовать» никто ничего не увидит. */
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
    const text = String(new FormData(event.currentTarget).get("text")).trim();
    setPending(true);
    const result = await request("POST", "/api/posts", { id: crypto.randomUUID(), text, share: item });
    setPending(false);
    if (result.error !== null) return setError(result.error);
    void reload("/api/posts");
    showToast({ id: "shared", title: "Запись в ленте" });
    onClose();
  }

  return (
    <Modal title="Поделиться в ленте" onClose={onClose}>
      <form onSubmit={send} className="mt-5 flex flex-col gap-4">
        {share ? (
          <div className="max-h-60 overflow-y-auto">
            <ShareCard share={share} />
          </div>
        ) : (
          !error && <div aria-hidden className="skeleton h-24 rounded-control" />
        )}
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
            {pending ? "Публикуем…" : "Опубликовать"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
