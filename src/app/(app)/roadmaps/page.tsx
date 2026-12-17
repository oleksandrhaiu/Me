import type { Metadata } from "next";
import { RoadmapsScreen } from "@/components/roadmaps/roadmaps-screen";

export const metadata: Metadata = { title: "Карты" };

export default function RoadmapsRoute() {
  return <RoadmapsScreen />;
}
