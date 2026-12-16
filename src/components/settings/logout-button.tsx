"use client";

import { logout } from "@/app/login/actions";
import { clearDevice } from "@/components/offline/queue";

export function LogoutButton() {
  async function leave() {
    await clearDevice();
    await logout();
  }

  return (
    <form action={leave}>
      <button type="submit" className="btn w-full py-3 text-danger">
        Выйти
      </button>
    </form>
  );
}
