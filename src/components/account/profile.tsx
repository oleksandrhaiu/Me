"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { useActionState, useState } from "react";
import { changePassword, saveProfile, type FormState } from "@/app/(app)/settings/actions";
import { LogoutButton } from "@/components/settings/logout-button";
import { DeleteAccount } from "./delete-account";
import { Photo } from "./photo";

function Result({ state, saved }: { state: FormState; saved: string }) {
  if (!state) return null;
  return (
    <p role="status" className={`text-sm ${state.error ? "text-danger" : "text-done"}`}>
      {state.error ?? saved}
    </p>
  );
}

export function Profile({
  name,
  photo: savedPhoto,
  bio,
  email,
  hasPassword,
}: {
  name: string;
  photo: string | null;
  bio: string | null;
  email: string;
  hasPassword: boolean;
}) {
  const [profileState, submitProfile, saving] = useActionState(saveProfile, null);
  const [passwordState, submitPassword, savingPassword] = useActionState(changePassword, null);
  const [photo, setPhoto] = useState(savedPhoto);

  return (
    <section aria-label={t("Профиль")} className="flex flex-col gap-5">
      <Photo person={{ name: name || t("Без имени"), photo }} email={email} onChange={setPhoto} />
      <form action={submitProfile} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          {t("Имя")}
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
        <label className="flex flex-col gap-1.5 text-sm text-muted">
          {t("О себе")}
          <textarea
            key={bio}
            name="bio"
            defaultValue={bio ?? ""}
            rows={1}
            maxLength={200}
            className="field field-sizing-content resize-none text-base"
          />
        </label>
        <p className="text-sm text-muted">
          {t("Имя видят все.")}{" "}
          <Link href="/settings/privacy" className="font-semibold text-primary hover:underline">
            {t("Что ещё видят другие")}
          </Link>
        </p>
        <Result state={profileState} saved={t("Сохранено")} />
        <button type="submit" disabled={saving} className="btn btn-primary self-start px-6">
          {t("Сохранить")}
        </button>
      </form>
      {hasPassword && (
        <details>
          <summary className="group-title fold w-fit">{t("Сменить пароль")}</summary>
          <form action={submitPassword} className="mt-3 flex flex-col gap-3">
            <input
              type="password"
              name="current"
              aria-label={t("Текущий пароль")}
              placeholder={t("Текущий пароль")}
              autoComplete="current-password"
              required
              className="field"
            />
            <input
              type="password"
              name="password"
              aria-label={t("Новый пароль")}
              placeholder={t("Новый, от 8 символов")}
              autoComplete="new-password"
              minLength={8}
              required
              className="field"
            />
            <Result
              state={passwordState}
              saved={t("Пароль изменён. На других устройствах нужно войти заново")}
            />
            <button type="submit" disabled={savingPassword} className="btn">
              {savingPassword ? t("Меняем…") : t("Сменить")}
            </button>
          </form>
        </details>
      )}
    </section>
  );
}

/** Последним на экране: выйти и удалить аккаунт. */
export function AccountExit({ hasPassword }: { hasPassword: boolean }) {
  return (
    <div className="flex items-center gap-5">
      <LogoutButton />
      <DeleteAccount hasPassword={hasPassword} />
    </div>
  );
}
