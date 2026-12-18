import { pageTitle } from "@/lib/i18n/server";
import { GamesScreen } from "@/components/games/games-screen";

export const generateMetadata = pageTitle("Игры");

export default function GamesPage() {
  return <GamesScreen />;
}
