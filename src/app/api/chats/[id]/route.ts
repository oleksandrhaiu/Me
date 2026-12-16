import { after } from "next/server";
import { readId, readJson, readNewId, readText, requireUserId, respond } from "@/lib/api";
import { getPerson, listMessages, markRead, sendMessage } from "@/lib/people/people";
import { buildShare, readShare } from "@/lib/people/share";
import { sendPush } from "@/lib/push/send";
import { loadContext } from "@/lib/today/context";

type Context = RouteContext<"/api/chats/[id]">;

export async function GET(_request: Request, { params }: Context) {
  return respond(async () => {
    const userId = await requireUserId();
    const id = await readId(params);
    const [peer, messages] = await Promise.all([getPerson(userId, id), listMessages(userId, id)]);
    return { peer, messages };
  });
}

export async function POST(request: Request, { params }: Context) {
  return respond(async () => {
    const userId = await requireUserId();
    const peer = await readId(params);
    const body = await readJson(request);
    const share = readShare(body.share);
    const notify = await sendMessage(
      userId,
      peer,
      readNewId(body.id) ?? crypto.randomUUID(),
      readText(body.text, 2000),
      share && (await buildShare(await loadContext(userId), share)),
    );
    if (notify) {
      after(async () => {
        const { name } = await getPerson(userId, userId);
        // Текст в уведомление не кладём: его видно на заблокированном экране.
        await sendPush(peer, {
          kind: "message",
          title: name,
          body: "Новое сообщение",
          url: `/people/chats/${userId}`,
        });
      });
    }
    return { ok: true };
  });
}

/** Переписка прочитана. */
export async function PATCH(_request: Request, { params }: Context) {
  return respond(async () => {
    await markRead(await requireUserId(), await readId(params));
    return { ok: true };
  });
}
