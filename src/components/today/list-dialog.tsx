"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { EmojiPicker } from "@/components/emoji-picker";
import { Modal } from "@/components/modal";
import { Segments } from "@/components/segments";
import { withFolder, withList } from "@/lib/rules/optimistic";
import { MAX_TAB_NOTE } from "@/lib/rules/sidebar";
import type { ListFolder, TaskList } from "@/lib/today/types";
import { useToday } from "./today-provider";
import { useSidebar } from "./use-sidebar";

type Target =
  /** folderId — папка, в которой создаём список. */
  | { kind: "list"; item?: TaskList; folderId?: string }
  | { kind: "folder"; item?: ListFolder };

const KINDS = [
  { key: "list", label: "Список" },
  { key: "folder", label: "Папка" },
] as const;

/** Новый список или папка, а также правка своих. */
export function ListDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const { state, act, setList } = useToday();
  const router = useRouter();
  const { item } = target;
  const folderId = target.kind === "list" ? (target.item?.folderId ?? target.folderId) : undefined;
  const { setNote } = useSidebar();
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
    setNote(`${kind}:${id}`, String(data.get("note")));
    onClose();
  }

  return (
    <Modal title={item ? (kind === "list" ? "Список" : "Папка") : folderId ? "Новый список" : "Добавить"} onClose={onClose}>
      <form onSubmit={save} className="mt-5 flex flex-col gap-4">
        {!item && !folderId && (
          <Segments label="Что добавить" options={KINDS} value={kind} onChange={setKind} />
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
              defaultValue={folderId ?? ""}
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
        <input
          name="note"
          aria-label="Описание"
          placeholder="Описание"
          defaultValue={item && state.sidebar.notes[`${kind}:${item.id}`]}
          maxLength={MAX_TAB_NOTE}
          autoComplete="off"
          className="field"
        />
        <button type="submit" className="btn btn-primary py-3">
          Сохранить
        </button>
      </form>
    </Modal>
  );
}
