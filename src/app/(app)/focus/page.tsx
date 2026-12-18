import { pageTitle } from "@/lib/i18n/server";
import { FocusScreen } from "@/components/focus/focus-screen";

export const generateMetadata = pageTitle("Фокус");

export default function FocusPage() {
  return <FocusScreen />;
}
