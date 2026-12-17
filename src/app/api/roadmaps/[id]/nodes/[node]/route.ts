import { readId, readJson, respond } from "@/lib/api";
import { deleteNode, readNodePatch, roadmapOwner, updateNode } from "@/lib/roadmaps";

type Context = RouteContext<"/api/roadmaps/[id]/nodes/[node]">;

const readIds = (params: Context["params"]) =>
  Promise.all([readId(params), readId(params.then(({ node }) => ({ id: node })))]);

export async function PATCH(request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const [map, node] = await readIds(params);
    await updateNode(owner, map, node, readNodePatch(await readJson(request)));
    return { ok: true };
  });
}

export async function DELETE(_request: Request, { params }: Context) {
  return respond(async () => {
    const owner = await roadmapOwner();
    const [map, node] = await readIds(params);
    await deleteNode(owner, map, node);
    return { ok: true };
  });
}
