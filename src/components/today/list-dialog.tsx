"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { Segments } from "@/components/segments";
import { LIST_COLOR_KEYS, LIST_COLORS, type ListColor } from "@/lib/rules/list-color";
import { withFolder, withList } from "@/lib/rules/optimistic";
import { MAX_TAB_NOTE } from "@/lib/rules/sidebar";
import type { ListFolder, TaskList } from "@/lib/today/types";
import { ListMark } from "./list-mark";
import { useToday } from "./today-provider";
import { useSidebar } from "./use-sidebar";

type Target =
  /** folderId — папка, в которой создаём список. */
  { kind: "list"; item?: TaskList; folderId?: string } | { kind: "folder"; item?: ListFolder };

const KINDS = [
  {
    key: "list",
    get label() {
      return t("Список");
    },
  },
  {
    key: "folder",
    get label() {
      return t("Папка");
    },
  },
] as const;

/** Новый список или папка, а также правка своих. */
export function ListDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const { state, act, setList } = useToday();
  const router = useRouter();
  const { item } = target;
  const folderId = target.kind === "list" ? (target.item?.folderId ?? target.folderId) : undefined;
  const { setNote } = useSidebar();
  const [kind, setKind] = useState(target.kind);
  const [color, setColor] = useState<ListColor | null>(item?.color ?? null);

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    if (!title) return;
    const id = item?.id ?? crypto.randomUUID();
    const method = item ? "PATCH" : "POST";
    if (kind === "folder") {
      const folder = { id, title, color };
      act(method, item ? `/api/folders/${id}` : "/api/folders", folder, withFolder(folder));
    } else {
      const list = { id, title, color, folderId: String(data.get("folder") ?? "") || null };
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
    <Modal
      title={
        item
          ? kind === "list"
            ? t("Список")
            : t("Папка")
          : folderId
            ? t("Новый список")
            : t("Добавить")
      }
      onClose={onClose}
    >
      <form onSubmit={save} className="mt-5 flex flex-col gap-4">
        {!item && !folderId && (
          <Segments label={t("Что добавить")} options={KINDS} value={kind} onChange={setKind} />
        )}
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="grid size-11 shrink-0 place-items-center rounded-control bg-foreground/8"
          >
            <ListMark kind={kind} color={color} className="size-5.5" />
          </span>
          <input
            name="title"
            aria-label={t("Название")}
            placeholder={t("Название")}
            defaultValue={item?.title}
            maxLength={60}
            autoComplete="off"
            autoFocus
            required
            className="field"
          />
        </div>
        <ColorPicker value={color} onChange={setColor} />
        {kind === "list" && state.folders.length > 0 && (
          <label className="flex flex-col gap-2 text-sm text-muted">
            {t("Папка")}
            <select
              name="folder"
              defaultValue={folderId ?? ""}
              className="field text-base text-foreground"
            >
              <option value="">{t("Без папки")}</option>
              {state.folders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <input
          name="note"
          aria-label={t("Описание")}
          placeholder={t("Описание")}
          defaultValue={item && state.sidebar.notes[`${kind}:${item.id}`]}
          maxLength={MAX_TAB_NOTE}
          autoComplete="off"
          className="field"
        />
        <button type="submit" className="btn btn-primary py-3">
          {t("Сохранить")}
        </button>
      </form>
    </Modal>
  );
}

/** Цвет значка: восемь кружков и «без цвета». Выбранный — с кольцом. */
function ColorPicker({
  value,
  onChange,
}: {
  value: ListColor | null;
  onChange: (color: ListColor | null) => void;
}) {
  const options: (ListColor | null)[] = [null, ...LIST_COLOR_KEYS];
  return (
    <div role="radiogroup" aria-label={t("Цвет")} className="grid grid-cols-9 justify-items-center">
      {options.map((key) => (
        <button
          key={key ?? "none"}
          type="button"
          role="radio"
          aria-checked={value === key}
          aria-label={key ?? t("Без цвета")}
          title={key ? undefined : t("Без цвета")}
          onClick={() => onChange(key)}
          className="grid aspect-square w-full max-w-10 place-items-center rounded-full transition-colors hover:bg-foreground/8"
        >
          <span
            style={key ? { background: LIST_COLORS[key] } : undefined}
            className={`size-5 rounded-full ${key ? "" : "border-2 border-foreground/25"} ${
              value === key ? "ring-2 ring-foreground ring-offset-2 ring-offset-raised" : ""
            }`}
          />
        </button>
      ))}
    </div>
  );
}
