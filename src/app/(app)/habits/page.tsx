import { pageTitle } from "@/lib/i18n/server";
import { HabitsScreen } from "@/components/habits/habits-screen";

export const generateMetadata = pageTitle("Привычки");

export default function HabitsPage() {
  return <HabitsScreen />;
}
