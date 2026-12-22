import { respond } from "@/lib/api";

const RELEASE = "https://api.github.com/repos/oleksandrhaiu/gloria/releases/latest";
const FILES = ["Gloria.dmg", "Gloria-Setup.exe"];

/** Последний выпуск приложения. Считается вышедшим, когда в нём есть файлы для обеих систем. */
export async function GET() {
  return respond(async () => {
    const answer = await fetch(RELEASE, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(5000),
      next: { revalidate: 600 },
    }).catch(() => null);
    const release = answer?.ok
      ? ((await answer.json()) as { tag_name?: string; assets?: { name: string }[] })
      : null;
    const names = new Set(release?.assets?.map(({ name }) => name));
    const ready = release?.tag_name && FILES.every((name) => names.has(name));
    return { version: ready ? release.tag_name!.replace(/^v/, "") : null };
  });
}
