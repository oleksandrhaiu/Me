import { pageTitle } from "@/lib/i18n/server";
import { RoadmapsScreen } from "@/components/roadmaps/roadmaps-screen";

export const generateMetadata = pageTitle("Карты");

export default function RoadmapsRoute() {
  return <RoadmapsScreen />;
}
