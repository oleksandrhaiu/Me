import { StatesScreen } from "@/components/states/states-screen";
import { pageTitle } from "@/lib/i18n/server";

export const generateMetadata = pageTitle("Все состояния");

/** Все виды задач, уведомлений и плашек на одной странице. Из меню на неё ссылки нет. */
export default function StatesPage() {
  return <StatesScreen />;
}
