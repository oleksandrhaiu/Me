import { readId, readJson, respond } from "@/lib/api";
import {
  deleteRoadmap,
  getRoadmap,
  readRoadmap,
  roadmapOwner,
  updateRoadmap,
} from "@/lib/roadmaps";

type Context = RouteContext<"/api/roadmaps/[id]">;

export async function GET(_request: Request, { params }: Context) {
  return respond(async () => getRoadmap(await roadmapOwner(), await readId(params)));
}

export async function PATCH(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    await updateRoadmap(owner, await readId(params), readRoadmap(await readJson(request)));
    return { ok: true };
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respond(async () => {
    await deleteRoadmap(await roadmapOwner(), await readId(params));
    return { ok: true };
  });
}
