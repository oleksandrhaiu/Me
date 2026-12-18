import { pageTitle } from "@/lib/i18n/server";
import { StateScreen } from "@/components/state-screen";

export const generateMetadata = pageTitle("Состояние");

export default function StatePage() {
  return <StateScreen />;
}
