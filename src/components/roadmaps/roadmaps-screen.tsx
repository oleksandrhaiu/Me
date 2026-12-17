"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loading } from "@/components/people/people-page";
import { request, useRemote } from "@/components/people/remote";
import { ProgressBar } from "@/components/progress-bar";
import { Screen } from "@/components/shell/screen";
import type { RoadmapCard } from "@/lib/rules/roadmaps";
import { ReadyDialog } from "./ready-dialog";
import { RoadmapDialog, type RoadmapName } from "./roadmap-dialog";

/** Все карты. Новая сразу открывается, чтобы её наполнять. */
export function RoadmapsScreen() {
  const router = useRouter();
  const { data: maps, error } = useRemote<RoadmapCard[]>("/api/roadmaps");
  const [adding, setAdding] = useState<"own" | "ready" | null>(null);

  async function create(path: string, body: object) {
    const id = crypto.randomUUID();
    const result = await request("POST", path, { id, ...body });
    if (result.error === null) router.push(`/roadmaps/${id}`);
    return result.error;
  }

  return (
    <Screen title="Карты">
      {!maps && <Loading error={error} />}
      {maps && (
        <>
          <ul className="grid gap-4 empty:hidden sm:grid-cols-2 lg:grid-cols-3">
            {maps.map((map) => (
              <li key={map.id}>
                <Link
                  href={`/roadmaps/${map.id}`}
                  className="card flex h-full flex-col gap-4 p-5 transition-colors hover:bg-raised"
                >
                  <span className="flex items-center gap-3">
                    <span aria-hidden className="text-2xl">
                      {map.emoji ?? "🗺️"}
                    </span>
                    <span className="min-w-0 flex-1 font-bold break-words">{map.title}</span>
                    <span className="shrink-0 text-sm text-muted">
                      {map.done} из {map.total}
                    </span>
                  </span>
                  <span className="mt-auto">
                    <ProgressBar
                      label={`Изучено: ${map.title}`}
                      value={map.total ? map.done / map.total : 0}
                    />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAdding("own")}
              className={`btn ${maps.length ? "" : "btn-primary"}`}
            >
              + Карта
            </button>
            <button type="button" onClick={() => setAdding("ready")} className="btn">
              Взять готовую
            </button>
          </div>
        </>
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
