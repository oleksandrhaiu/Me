"use client";

import { t } from "@/lib/i18n";
import { logout } from "@/app/login/actions";
import { forgetRemote } from "@/components/people/remote";
import { clearDevice } from "@/components/offline/queue";

export function LogoutButton() {
  async function leave() {
    forgetRemote();
    await clearDevice();
    await logout();
  }

  return (
    <form action={leave}>
      <button type="submit" className="btn px-6 text-danger">
        {t("Выйти")}
      </button>
    </form>
  );
}
