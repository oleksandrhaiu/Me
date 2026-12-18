import { t } from "@/lib/i18n";
import { readText, requireUserId, respond } from "@/lib/api";
import { steamArt, twitchArt } from "@/lib/games";
import { RuleError } from "@/lib/rules/error";

const WAIT_MS = 5000;
const WEEK = 7 * 24 * 60 * 60;
const plain = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** Есть ли картинка. Twitch вместо пропавшей переадресует на заглушку. */
async function exists(url: string) {
  const answer = await fetch(url, {
    method: "HEAD",
    redirect: "manual",
    signal: AbortSignal.timeout(WAIT_MS),
  });
  return answer.ok;
}

async function fromSteam(name: string): Promise<string | null> {
  const query = new URLSearchParams({ term: name, l: "english", cc: "us" });
  const answer = await fetch(`https://store.steampowered.com/api/storesearch/?${query}`, {
    signal: AbortSignal.timeout(WAIT_MS),
  });
  if (!answer.ok) return null;
  const { items = [] } = (await answer.json()) as { items?: { id: number; name: string }[] };
  // Похожее название не подходит: чужая обложка хуже, чем никакой.
  const game = items.find((item) => plain(item.name) === plain(name));
  if (!game) return null;
  const url = steamArt(game.id, "library_600x900.jpg");
  return (await exists(url)) ? url : null;
}

async function fromTwitch(name: string): Promise<string | null> {
  const url = twitchArt(encodeURIComponent(name));
  return (await exists(url)) ? url : null;
}

/** Обложка игры, которой нет в каталоге: в Steam и на Twitch уходит только её название. */
export async function GET(request: Request) {
  return respond(async () => {
    await requireUserId();
    const name = readText(new URL(request.url).searchParams.get("name"), 60);
    if (!name) throw new RuleError(t("Неверный запрос"), 400);
    const url =
      (await fromSteam(name).catch(() => null)) ?? (await fromTwitch(name).catch(() => null));
    return new Response(null, {
      status: url ? 302 : 404,
      headers: { ...(url && { Location: url }), "Cache-Control": `private, max-age=${WEEK}` },
    });
  });
}
