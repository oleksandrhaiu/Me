"use client";

import { t } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import type { Person } from "@/lib/people/types";
import { type Area, resizeImage, uploadImage } from "@/lib/resize-image";
import { Avatar } from "./avatar";
import { PhotoCrop } from "./photo-crop";

const SIDE = 384;

/** Аватар, который можно заменить фотографией. Нужную часть выбирают в окне. */
export function Photo({
  person,
  email,
  onChange,
}: {
  person: Pick<Person, "name" | "photo">;
  email: string;
  onChange: (photo: string | null) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);

  function close() {
    if (picked) URL.revokeObjectURL(picked.url);
    setPicked(null);
  }

  async function change(job: () => Promise<{ photo: string | null }>) {
    setPending(true);
    setError(null);
    try {
      onChange((await job()).photo);
      router.refresh();
    } catch (reason) {
      setError((reason as Error).message);
    }
    setPending(false);
  }
  const upload = (file: File, area: Area) =>
    change(async () =>
      uploadImage("/api/avatar", await resizeImage(file, { maxSide: SIDE, area })),
    );
  const remove = () =>
    change(async () => {
      const response = await fetch("/api/avatar", { method: "DELETE" }).catch(() => null);
      if (!response?.ok) throw new Error("Не получилось убрать фото");
      return { photo: null };
    });

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        aria-label={t("Загрузить фото")}
        title={t("Загрузить фото")}
        disabled={pending}
        onClick={() => input.current?.click()}
        className="group relative rounded-full"
      >
        <Avatar
          person={person}
          className={`size-16 text-3xl transition ${pending ? "opacity-40" : ""}`}
        />
        <span className="absolute right-0 bottom-0 grid size-6 place-items-center rounded-full bg-primary text-background ring-4 ring-background transition group-hover:scale-110">
          <Icon path={ICONS.image} className="size-3.5" />
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-start text-sm">
        <p className="w-full truncate text-lg font-bold">{person.name}</p>
        <p className="w-full truncate text-muted">{pending ? t("Загружаем…") : email}</p>
        {person.photo && !pending && (
          <button
            type="button"
            onClick={() => void remove()}
            className="font-bold text-muted transition-colors hover:text-foreground"
          >
            {t("Убрать фото")}
          </button>
        )}
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setError(null);
          setPicked({ file, url: URL.createObjectURL(file) });
        }}
      />
      {picked && (
        <PhotoCrop
          url={picked.url}
          onClose={close}
          onError={() => {
            close();
            setError(t("Не получилось открыть картинку. Подойдёт JPEG, PNG или WebP"));
          }}
          onSave={(area) => {
            close();
            void upload(picked.file, area);
          }}
        />
      )}
    </div>
  );
}
