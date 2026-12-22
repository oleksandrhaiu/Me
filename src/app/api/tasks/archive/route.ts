import { respondWithToday } from "@/lib/api";
import { emptyTrash } from "@/lib/today/tasks";

/** Очищает корзину дел. */
export async function DELETE() {
  return respondWithToday(emptyTrash);
}
