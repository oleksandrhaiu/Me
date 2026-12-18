import { readId, readJson, readNewId, respond, requireUserId } from "@/lib/api";
import { t } from "@/lib/i18n";
import { inviteToHabit, leaveTogether, loadTogether } from "@/lib/people/habits";
import { RuleError } from "@/lib/rules/error";
import { loadContext } from "@/lib/today/context";

/** Позвать друга: { friend }. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/habits/[id]/together">,
) {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    const friend = readNewId((await readJson(request)).friend);
    if (!friend) throw new RuleError(t("Неверный запрос"), 400);
    await inviteToHabit(context, await readId(params), friend);
    return loadTogether(context);
  });
}

/** Делать дальше одному. */
export async function DELETE(
  _request: Request,
  { params }: RouteContext<"/api/habits/[id]/together">,
) {
  return respond(async () => {
    const context = await loadContext(await requireUserId());
    await leaveTogether(context, await readId(params));
    return loadTogether(context);
  });
}
