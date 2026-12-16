"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EmojiPicker } from "@/components/emoji-picker";
import { Modal } from "@/components/modal";
import { withFolder, withList, withoutFolder, withoutList } from "@/lib/rules/optimistic";
import type { ListFolder, TaskList } from "@/lib/today/types";
import { useToday } from "./today-provider";

type Target = { kind: "list"; item?: TaskList } | { kind: "folder"; item?: ListFolder };

const NAMES = { list: "Список", folder: "Папка" };

/** Новый список или папка, а также правка своих. */
export function ListDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const { state, act, setList } = useToday();
  const router = useRouter();
  const { item } = target;
  const [kind, setKind] = useState(target.kind);
  const [emoji, setEmoji] = useState(item?.emoji ?? null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title) return;
    const id = item?.id ?? crypto.randomUUID();
    const method = item ? "PATCH" : "POST";
    if (kind === "folder") {
      const folder = { id, title, emoji };
      act(method, item ? `/api/folders/${id}` : "/api/folders", folder, withFolder(folder));
    } else {
      const list = { id, title, emoji, folderId: String(data.get("folder") ?? "") || null };
      act(method, item ? `/api/lists/${id}` : "/api/lists", list, withList(list));
      if (!item) {
        setList(`list:${id}`);
        router.push("/");
      }
    }
    onClose();
  }

  function remove(id: string) {
    if (kind === "folder") {
      act("DELETE", `/api/folders/${id}`, undefined, withoutFolder(id));
    } else {
      act("DELETE", `/api/lists/${id}`, undefined, withoutList(id));
      setList("today");
    }
    onClose();
  }

  return (
    <Modal title={item ? NAMES[kind] : "Добавить"} onClose={onClose}>
      <form onSubmit={save} className="mt-5 flex flex-col gap-4">
        {!item && (
          <div role="group" aria-label="Что добавить" className="flex gap-1 rounded-control bg-white/5 p-1">
            {(["list", "folder"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
                className="flex-1 rounded-lg py-2 text-sm font-bold text-muted transition-colors aria-pressed:bg-primary aria-pressed:text-background"
              >
                {NAMES[option]}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-control bg-white/7 text-2xl"
          >
            {emoji ?? (kind === "folder" ? "📁" : "📋")}
          </span>
          <input
            name="title"
            aria-label="Название"
            placeholder="Название"
            defaultValue={item?.title}
            maxLength={60}
            autoComplete="off"
            autoFocus
            required
            className="field"
          />
        </div>
        <EmojiPicker value={emoji} onChange={setEmoji} />
        {kind === "list" && state.folders.length > 0 && (
          <label className="flex flex-col gap-2 text-sm text-muted">
            Папка
            <select
              name="folder"
              defaultValue={(target.kind === "list" && target.item?.folderId) || ""}
              className="field text-base text-foreground"
            >
              <option value="">Без папки</option>
              {state.folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.emoji ?? "📁"} {folder.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {item && (
          <p className="text-sm text-muted">
            {kind === "folder"
              ? "Если удалить папку, списки останутся"
              : "Если удалить список, дела останутся"}
          </p>
        )}
        <div className="flex gap-2">
          {item && (
            <button type="button" onClick={() => remove(item.id)} className="btn py-3 text-danger">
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
