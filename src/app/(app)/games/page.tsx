import type { Metadata } from "next";
import { GamesScreen } from "@/components/games/games-screen";

export const metadata: Metadata = { title: "Игры" };

export default function GamesPage() {
  return <GamesScreen />;
}
