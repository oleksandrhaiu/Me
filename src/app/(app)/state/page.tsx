import type { Metadata } from "next";
import { StateScreen } from "@/components/state-screen";

export const metadata: Metadata = { title: "Состояние" };

export default function StatePage() {
  return <StateScreen />;
}
