import type { Metadata } from "next";
import { FocusScreen } from "@/components/focus/focus-screen";

export const metadata: Metadata = { title: "Фокус" };

export default function FocusPage() {
  return <FocusScreen />;
}
