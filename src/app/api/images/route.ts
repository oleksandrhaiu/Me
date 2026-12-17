import { requireUserId, respond } from "@/lib/api";
import { addNoteImage, readImage } from "@/lib/files";

const MAX_BYTES = 4 * 1024 * 1024;

export async function POST(request: Request) {
  return respond(async () => {
    const userId = await requireUserId();
    return { id: await addNoteImage(userId, await readImage(request, MAX_BYTES)) };
  });
}
