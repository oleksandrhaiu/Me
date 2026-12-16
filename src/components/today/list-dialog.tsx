"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Modal } from "@/components/modal";
import { withList, withoutList } from "@/lib/rules/optimistic";
import type { TaskList } from "@/lib/today/types";
import { useToday } from "./today-provider";

/** Новый список или правка своего. */
export function ListDialog({ list, onClose }: { list?: TaskList; onClose: () => void }) {
  const { act, setList } = useToday();
  const router = useRouter();

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title")).trim();
    if (!title) return;
    const next = { id: list?.id ?? crypto.randomUUID(), title };
    if (list) act("PATCH", `/api/lists/${list.id}`, { title }, withList(next));
    else {
      act("POST", "/api/lists", next, withList(next));
      setList(`list:${next.id}`);
      router.push("/");
    }
    onClose();
  }

  return (
    <Modal title={list ? "Список" : "Новый список"} onClose={onClose}>
      <form onSubmit={save} className="mt-4 flex flex-col gap-4">
        <input
          name="title"
          aria-label="Название"
          placeholder="Например, «Работа»"
          defaultValue={list?.title}
          maxLength={60}
          autoComplete="off"
          autoFocus
          required
          className="field"
        />
        {list && <p className="text-sm text-muted">Если удалить список, дела останутся</p>}
        <div className="flex gap-2">
          {list && (
            <button
              type="button"
              onClick={() => {
                act("DELETE", `/api/lists/${list.id}`, undefined, withoutList(list.id));
                setList("today");
                onClose();
              }}
              className="btn py-3 text-danger"
            >
              Удалить
            </button>
          )}
          <button type="submit" className="btn btn-primary flex-1 py-3">
            Сохранить
          </button>
        </div>
      </form>
    </Modal>
  );
}
