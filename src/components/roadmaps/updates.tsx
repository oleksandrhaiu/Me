"use client";

import { t } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Modal } from "@/components/modal";
import { request, useRemote } from "@/components/people/remote";
import { useSavedText } from "@/components/use-saved";

interface Update {
  key: string;
  title: string;
  place: string | null;
}

const pathOf = (id: string) => `/api/roadmaps/${id}/updates`;

/** Темы, которые человек уже видел, браузер помнит: повторно о них не напоминаем. */
function useSeen(id: string, updates: Update[] | undefined) {
  const [saved, save] = useSavedText(`me:map-seen:${id}`);
  const seen = new Set(saved?.split(" "));
  return {
    fresh: saved === null ? [] : (updates ?? []).filter(({ key }) => !seen.has(key)),
    first: saved === null,
    remember: () => updates && save(updates.map(({ key }) => key).join(" ")),
  };
}

/** Плашка «Новое», когда на roadmap.sh что-то добавили. Первая сверка — точка отсчёта. */
export function NewTopics({ id, onOpen }: { id: string; onOpen: () => void }) {
  const { data } = useRemote<Update[]>(pathOf(id));
  const { fresh, first, remember } = useSeen(id, data);
  useEffect(() => {
    if (first) remember();
  });
  if (fresh.length === 0) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="min-h-9 rounded-full bg-glow/15 px-3.5 text-sm font-bold text-glow transition-colors hover:bg-glow/25"
    >
      {t("Новое: {0}", fresh.length)}
    </button>
  );
}

/** Чего в карте нет, а на roadmap.sh есть. Своё при этом не меняется: только добавляем. */
export function UpdatesDialog({
  id,
  onAdded,
  onClose,
}: {
  id: string;
  onAdded: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { data, error, reload } = useRemote<Update[]>(pathOf(id));
  const { remember } = useSeen(id, data);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Сначала то, что встанет в этапы карты, новые этапы в конце.
  const places = Map.groupBy(
    (data ?? []).toSorted((a, b) => Number(a.place === null) - Number(b.place === null)),
    ({ place }) => place ?? t("Новые этапы"),
  );

  function close() {
    remember();
    onClose();
  }

  async function add() {
    setPending(true);
    const result = await request("POST", pathOf(id), { keys: [...chosen] });
    if (result.error !== null) {
      setFailure(result.error);
      setPending(false);
      return;
    }
    await Promise.all([onAdded(), reload()]);
    close();
  }

  const toggle = (key: string) =>
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <Modal title={t("Есть на roadmap.sh")} onClose={close}>
      {!data && <p className="mt-4 text-muted">{error ?? t("Сверяю…")}</p>}
      {data?.length === 0 && <p className="mt-4 text-muted">{t("В карте уже всё есть")}</p>}
      {data && data.length > 0 && (
        <>
          <p className="mt-2 text-sm text-muted">
            {t("Твоё не изменится, выбранное добавится в карту")}
          </p>
          <div className="-mx-2 mt-3 max-h-[50dvh] overflow-y-auto [scrollbar-width:thin]">
            {[...places].map(([place, updates]) => (
              <section key={place}>
                <h3 className="px-2 pt-3 pb-1 text-sm font-bold text-muted">{place}</h3>
                {updates.map(({ key, title }) => (
                  <button
                    key={key}
                    type="button"
                    role="checkbox"
                    aria-checked={chosen.has(key)}
                    onClick={() => toggle(key)}
                    className="group flex min-h-11 w-full items-center gap-3 rounded-control px-2 text-left transition-colors hover:bg-white/6"
                  >
                    <span className="grid size-5.5 shrink-0 place-items-center rounded-md border-2 border-white/30 group-aria-checked:border-primary group-aria-checked:bg-primary">
                      {chosen.has(key) && (
                        <Icon
                          path={ICONS.check}
                          className="size-3.5 text-background [stroke-width:2.8]"
                        />
                      )}
                    </span>
                    {title}
                  </button>
                ))}
              </section>
            ))}
          </div>
          {failure && (
            <p role="alert" className="mt-3 text-sm text-danger">
              {failure}
            </p>
          )}
          <button
            type="button"
            disabled={chosen.size === 0 || pending}
            onClick={() => void add()}
            className="btn btn-primary mt-4 w-full py-3"
          >
            {chosen.size > 0 ? t("Добавить: {0}", chosen.size) : t("Выбери темы")}
          </button>
        </>
      )}
    </Modal>
  );
}
