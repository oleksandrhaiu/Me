import { logout } from "@/app/login/actions";

export default function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Правила и настройки</h1>
      <form action={logout}>
        <button type="submit" className="card w-full px-4 py-3 font-bold text-danger">
          Выйти
        </button>
      </form>
    </div>
  );
}
