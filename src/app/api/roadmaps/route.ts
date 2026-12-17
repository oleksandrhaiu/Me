import { readJson, readNewId, respond } from "@/lib/api";
import { addRoadmap, listRoadmaps, readRoadmap, roadmapOwner } from "@/lib/roadmaps";

export async function GET() {
  return respond(async () => listRoadmaps(await roadmapOwner()));
}

export async function POST(request: Request) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const body = await readJson(request);
    await addRoadmap(owner, readNewId(body.id), readRoadmap(body));
    return { ok: true };
  });
}
