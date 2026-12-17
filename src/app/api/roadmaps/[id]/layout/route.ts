import { readId, respond } from "@/lib/api";
import { clearPlaces, roadmapOwner } from "@/lib/roadmaps";

/** Забывает, куда блоки сдвинули руками. */
export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/roadmaps/[id]/layout">,
) {
  return respond(async () => {
    await clearPlaces(await roadmapOwner(), await readId(params));
    return { ok: true };
  });
}
