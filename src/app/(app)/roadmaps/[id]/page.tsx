import { pageTitle } from "@/lib/i18n/server";
import { RoadmapScreen } from "@/components/roadmaps/roadmap-screen";

export const generateMetadata = pageTitle("Карта");

export default async function RoadmapRoute({ params }: PageProps<"/roadmaps/[id]">) {
  const { id } = await params;
  return <RoadmapScreen key={id} id={id} />;
}
