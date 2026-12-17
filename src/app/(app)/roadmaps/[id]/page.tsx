import type { Metadata } from "next";
import { RoadmapScreen } from "@/components/roadmaps/roadmap-screen";

export const metadata: Metadata = { title: "Карта" };

export default async function RoadmapRoute({ params }: PageProps<"/roadmaps/[id]">) {
  const { id } = await params;
  return <RoadmapScreen key={id} id={id} />;
}
