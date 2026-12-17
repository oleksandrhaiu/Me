"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { changePassword, saveProfile, type FormState } from "@/app/(app)/settings/actions";
import { EmojiPicker } from "@/components/emoji-picker";
import { LogoutButton } from "@/components/settings/logout-button";
import { DeleteAccount } from "./delete-account";
import { Photo } from "./photo";

function Result({ state, saved }: { state: FormState; saved: string }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.error ? "text-danger" : "text-success"}`}>
      {state.error ?? saved}
    </p>
  );
}

export function Profile({
  id,
  name,
  emoji: saved,
  photo: savedPhoto,
  bio,
  email,
  hasPassword,
}: {
  id: string;
  name: string;
  emoji: string | null;
  photo: string | null;
  bio: string | null;
  email: string;
  hasPassword: boolean;
}) {
  const [profileState, submitProfile, saving] = useActionState(saveProfile, null);
  const [passwordState, submitPassword, savingPassword] = useActionState(changePassword, null);
  const [emoji, setEmoji] = useState(saved);
  const [photo, setPhoto] = useState(savedPhoto);

  return (
    <section aria-label="Профиль" className="card flex flex-col gap-5 p-6">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{name || "Без имени"}</p>
          <p className="truncate text-sm text-muted">{email}</p>
        </div>
        <Link href={`/people/${id}`} className="btn shrink-0 px-3 py-2 text-sm">
          Мои записи
        </Link>
      </div>
      <Photo person={{ name: name || email, emoji, photo }} onChange={setPhoto} />
      <form action={submitProfile} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm text-muted">
          Имя
          <input
            // После сохранения поле берёт новое имя.
            key={name}
            name="name"
            defaultValue={name}
            maxLength={40}
            autoComplete="given-name"
            required
            className="field text-base"
          />
        </label>
        <label className="flex flex-col gap-2 text-sm text-muted">
          О себе
          <textarea
            key={bio}
            name="bio"
            defaultValue={bio ?? ""}
            rows={2}
            maxLength={200}
            className="field field-sizing-content resize-none text-base"
          />
        </label>
        <details>
          <summary className="font-bold">Эмодзи вместо фото</summary>
          <div className="mt-3">
            <EmojiPicker value={emoji} onChange={setEmoji} />
          </div>
        </details>
        <input type="hidden" name="emoji" value={emoji ?? ""} />
        <p className="text-sm text-muted">Имя, аватар и «О себе» видят все, почту — никто. Очки и стрики — только если
          участвуешь в рейтинге</p>
        <Result state={profileState} saved="Сохранено" />
        <button type="submit" disabled={saving} className="btn">
          Сохранить
        </button>
      </form>
      {hasPassword && (
        <details>
          <summary className="font-bold">Сменить пароль</summary>
          <form action={submitPassword} className="mt-3 flex flex-col gap-3">
            <input
              type="password"
              name="current"
              aria-label="Текущий пароль"
              placeholder="Текущий пароль"
              autoComplete="current-password"
              required
              className="field"
            />
            <input
              type="password"
              name="password"
              aria-label="Новый пароль"
              placeholder="Новый, от 8 символов"
              autoComplete="new-password"
              minLength={8}
              required
              className="field"
            />
            <Result state={passwordState} saved="Пароль изменён. На других устройствах нужно войти заново" />
            <button type="submit" disabled={savingPassword} className="btn">
              {savingPassword ? "Меняем…" : "Сменить"}
            </button>
          </form>
        </details>
      )}
      <LogoutButton />
      <DeleteAccount hasPassword={hasPassword} />
    </section>
  );
}
