import { requireUserId, respond } from "@/lib/api";
import { readImage, setPhoto } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

const MAX_BYTES = 1024 * 1024;

const change = (request: Request, remove: boolean) =>
  respond(async () => {
    const userId = await requireUserId();
    const photo = await setPhoto(userId, remove ? null : await readImage(request, MAX_BYTES));
    // Копия в токене нужна меню: оно рисуется раньше, чем приходят данные.
    const supabase = await createClient();
    await supabase.auth.updateUser({ data: { photo } });
    await supabase.auth.refreshSession();
    return { photo };
  });

export const POST = (request: Request) => change(request, false);
export const DELETE = (request: Request) => change(request, true);
