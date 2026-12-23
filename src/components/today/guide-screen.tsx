"use client";

import { useRouter } from "next/navigation";
import { setIntroSeen } from "@/components/intro/seen";
import { t } from "@/lib/i18n";
import { parseQuick } from "@/lib/rules/quick-add";
import { guideExample, guideLists, quickGuide } from "./quick-guide";
import { useToday } from "./today-provider";

/** Пример, как он выглядит в поле: узнанные слова на плашках. */
function Example({ text, large = false }: { text: string; large?: boolean }) {
  const { dayDate } = useToday().state;
  const { marks } = parseQuick(text, {
    today: dayDate,
    now: "12:00",
    lists: guideLists(),
    points: true,
  });
  return (
    <span className={large ? "text-lg leading-8 font-semibold" : "leading-7"}>
      {marks.map(({ from, to }, index) => (
        <span key={from}>
          {text.slice(marks[index - 1]?.to ?? 0, from)}
          <mark className="rounded-md bg-primary/25 box-decoration-clone px-1 py-0.5 text-foreground">
            {text.slice(from, to)}
          </mark>
        </span>
      ))}
      {text.slice(marks.at(-1)?.to ?? 0)}
    </span>
  );
}

/** Что можно писать прямо в новой задаче. */
export function GuideScreen() {
  const { pointsMode } = useToday().state.prefs;
  const router = useRouter();
  return (
    <>
      <div className="flex flex-col gap-3">
        <p className="card p-4">
          <Example text={guideExample()} large />
        </p>
        <p className="text-muted">
          {t(
            "Пиши в новой задаче обычными словами: срок, время и список поставятся сами, а из названия эти слова уйдут. Не то узнал — Backspace сразу после слова вернёт его в название.",
          )}
        </p>
        <button
          type="button"
          onClick={() => {
            setIntroSeen(false);
            router.push("/");
          }}
          className="btn self-start"
        >
          {t("Показать знакомство")}
        </button>
      </div>
      {quickGuide(pointsMode === "points").map(({ kind, title, note, examples }) => (
        <section key={kind} aria-labelledby={`guide-${kind}`} className="flex flex-col gap-2">
          <h2 id={`guide-${kind}`} className="group-title px-4">
            {title}
          </h2>
          <ul className="group-card">
            {examples.map((text) => (
              <li key={text} className="row-line px-3 py-2">
                <Example text={text} />
              </li>
            ))}
          </ul>
          <p className="px-4 text-sm text-muted">{note}</p>
        </section>
      ))}
      <section aria-labelledby="guide-links" className="flex flex-col gap-2">
        <h2 id="guide-links" className="group-title px-4">
          {t("Ссылки")}
        </h2>
        <p className="px-4 text-muted">
          {t(
            "Адреса вроде google.com в названии и в заметке сами становятся ссылками. В заметке ссылку открывает Cmd или Ctrl с нажатием.",
          )}
        </p>
      </section>
    </>
  );
}
