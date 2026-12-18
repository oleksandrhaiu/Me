"use client";

import { t } from "@/lib/i18n";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Loading } from "@/components/people/people-page";
import { request, useRemote } from "@/components/people/remote";
import { Screen } from "@/components/shell/screen";
import { useToday } from "@/components/today/today-provider";
import type { RoadmapCard } from "@/lib/rules/roadmaps";
import { MapCard } from "./map-card";
import { ReadyDialog } from "./ready-dialog";
import { RoadmapDialog, type RoadmapName } from "./roadmap-dialog";

/** Наши готовые карты. Число этапов сверяет тест. */
export const READY_CARDS = [
  {
    id: "frontend",
    get title() {
      return t("Фронтенд");
    },
    emoji: "🎨",
    stages: 12,
  },
  {
    id: "backend",
    get title() {
      return t("Бэкенд");
    },
    emoji: "⚙️",
    stages: 12,
  },
];

const TILE =
  "flex min-h-20 items-center gap-4 rounded-card bg-white/4 p-5 text-left transition-colors hover:bg-white/8";

/** Все карты. Новая сразу открывается, чтобы её наполнять. */
export function RoadmapsScreen() {
  const router = useRouter();
  const { showToast } = useToday();
  const { data: maps, error, reload } = useRemote<RoadmapCard[]>("/api/roadmaps");
  const [adding, setAdding] = useState<"own" | "ready" | null>(null);
  const [changing, setChanging] = useState<RoadmapCard | null>(null);
  const [taking, setTaking] = useState<string | null>(null);

  async function create(path: string, body: object) {
    const id = crypto.randomUUID();
    const result = await request("POST", path, { id, ...body });
    if (result.error === null) router.push(`/roadmaps/${id}`);
    return result.error;
  }

  async function change(method: "PATCH" | "DELETE", name?: RoadmapName) {
    const result = await request(method, `/api/roadmaps/${changing!.id}`, name);
    if (result.error === null) await reload();
    return result.error;
  }

  async function take(ready: string) {
    setTaking(ready);
    const failure = await create("/api/roadmaps/import", { ready });
    setTaking(null);
    if (failure) showToast({ id: "roadmap", title: failure, tone: "error" });
  }

  const offered = READY_CARDS.filter(({ title }) => !maps?.some((map) => map.title === title));

  return (
    <Screen title={t("Карты")}>
      {!maps && <Loading error={error} />}
      {maps && (
        <div className="flex flex-col gap-10">
          <ul className="grid gap-4 empty:hidden sm:grid-cols-2">
            {maps.map((map) => {
              const next = map.stages.find(({ part }) => part < 1);
              return (
                <li key={map.id} className="relative">
                  <Link href={`/roadmaps/${map.id}`} className="group block h-full rounded-card">
                    <MapCard
                      title={map.title}
                      emoji={map.emoji}
                      note={
                        next
                          ? t("Дальше: {0}", next.title)
                          : map.total
                            ? t("Пройдена")
                            : t("Пока пусто")
                      }
                      stages={map.stages.map(({ part }) => part)}
                    >
                      {map.total > 0 && (
                        <span className="shrink-0 tabular-nums">
                          {t("{0} из {1}", map.done, map.total)}
                        </span>
                      )}
                    </MapCard>
                  </Link>
                  <button
                    type="button"
                    aria-label={t("Изменить или удалить: {0}", map.title)}
                    title={t("Изменить или удалить")}
                    onClick={() => setChanging(map)}
                    className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-background/50 transition-colors hover:bg-background/80"
                  >
                    <Icon path={ICONS.more} className="size-5 [stroke-width:2.2]" />
                  </button>
                </li>
              );
            })}
          </ul>
          {offered.length > 0 && (
            <section aria-labelledby="ready">
              <h2 id="ready" className="mb-4 text-lg font-bold">
                {t("Готовые")}
              </h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {offered.map(({ id, title, emoji, stages }) => (
                  <li key={id}>
                    <button
                      type="button"
                      disabled={taking !== null}
                      onClick={() => void take(id)}
                      className="group block h-full w-full rounded-card text-left disabled:opacity-60"
                    >
                      <MapCard
                        title={title}
                        emoji={emoji}
                        note={t("{0} этапов с практикой", stages)}
                        stages={Array.from({ length: stages }, () => 0)}
                      >
                        <span className="shrink-0 font-bold text-foreground">
                          {taking === id ? t("Беру…") : t("Взять")}
                        </span>
                      </MapCard>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <button type="button" onClick={() => setAdding("own")} className={TILE}>
              <Icon path={ICONS.plus} className="size-6 shrink-0 text-primary" />
              <span>
                <span className="block font-bold">{t("Своя карта")}</span>
                <span className="text-sm text-muted">{t("С чистого листа")}</span>
              </span>
            </button>
            <button type="button" onClick={() => setAdding("ready")} className={TILE}>
              <Icon path={ICONS.share} className="size-6 shrink-0 rotate-180 text-primary" />
              <span>
                <span className="block font-bold">{t("Загрузить")}</span>
                <span className="text-sm text-muted">{t("Из текста или по ссылке")}</span>
              </span>
            </button>
          </div>
        </div>
      )}
      {changing && (
        <RoadmapDialog
          map={changing}
          onSave={(name) => change("PATCH", name)}
          onDelete={() => change("DELETE")}
          onClose={() => setChanging(null)}
        />
      )}
      {adding === "own" && (
        <RoadmapDialog
          onSave={(map: RoadmapName) => create("/api/roadmaps", map)}
          onClose={() => setAdding(null)}
        />
      )}
      {adding === "ready" && (
        <ReadyDialog
          onImport={(body) => create("/api/roadmaps/import", body)}
          onClose={() => setAdding(null)}
        />
      )}
    </Screen>
  );
}
