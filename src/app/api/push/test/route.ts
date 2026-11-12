import { requireUserId, respond } from "@/lib/api";
import { sendPush } from "@/lib/push/send";

export async function POST() {
  return respond(async () => ({
    sent: await sendPush(await requireUserId(), {
      kind: "test",
      title: "Проверка связи",
      body: "Уведомления работают",
    }),
  }));
}
