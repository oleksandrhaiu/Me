import { BACKEND } from "./backend";
import { FRONTEND } from "./frontend";

/** Карты, которые мы собрали сами. У человека появляется своя копия, её можно менять. */
export const READY = {
  frontend: { title: "Фронтенд", emoji: "🎨", slug: "frontend", text: FRONTEND },
  backend: { title: "Бэкенд", emoji: "⚙️", slug: "backend", text: BACKEND },
} as const;
