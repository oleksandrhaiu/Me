import { readId, requireUserId, respond } from "@/lib/api";
import { openNoteImage } from "@/lib/files";

export async function GET(_request: Request, { params }: RouteContext<"/api/images/[id]">) {
  return respond(async () => {
    const image = await openNoteImage(await requireUserId(), await readId(params));
    return new Response(image, {
      headers: {
        "Content-Type": image.type,
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
