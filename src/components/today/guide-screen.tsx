"use client";

import { useMemo, useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { t } from "@/lib/i18n";
import { parseQuick, type MarkKind, type Quick } from "@/lib/rules/quick-add";
import { zonedClock } from "@/lib/rules/time";
import { DifficultyMark } from "./difficulty";
import { ListMark } from "./list-mark";
import { guideExample, guideLists, quickGuide } from "./quick-guide";
import { QuickMarks } from "./quick-hints";
import { whenText } from "./task-menus";
import { remindLabel, repeatLabel } from "./task-options";
import { PRIORITY_CHECK } from "./task-row";
import { useServerNow, useToday } from "./today-provider";
import { hasPoints } from "@/lib/rules/prefs";

/** Разбор как в настоящем поле, а список «универ» из примера есть всегда. */
function useParse() {
  const { state } = useToday();
  const { dayDate, timeZone, prefs } = state;
  const clock = zonedClock(new Date(useServerNow()), timeZone).slice(0, 5);
  return useMemo(() => {
    const lists = [...state.lists, ...guideLists()];
    const parse = (text: string) =>
      parseQuick(text, {
        today: dayDate,
        now: clock,
        lists,
        folders: state.folders,
        points: hasPoints(prefs.pointsMode),
      });
    return { parse, lists };
  }, [state.lists, state.folders, dayDate, clock, prefs.pointsMode]);
}

/** Пример, как он выглядит в поле: узнанные слова на плашках. */
function Example({ text, marks }: { text: string; marks: Quick["marks"] }) {
  return (
    <span className="leading-7">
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

/** Какой получится задача: та же строка, что в списке. */
function Result({ quick, listTitle }: { quick: Quick; listTitle?: string }) {
  const { dayDate } = useToday().state;
  const { title, day, time, remind, repeat, priority = 0, difficulty, tags } = quick;
  const part = "flex items-center gap-1";
  return (
    <div className="flex min-h-14 items-center gap-3">
      <span
        aria-hidden
        className={`size-5.5 shrink-0 rounded-full border-2 ${PRIORITY_CHECK[priority] ?? "border-muted/60"}`}
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{title || t("Без названия")}</p>
        <div className="flex flex-wrap gap-x-3 text-sm text-muted">
          {day && (
            <span className={`${part} ${day === dayDate ? "text-today" : ""}`}>
              <Icon path={ICONS.calendar} className="size-3.5" />
              {whenText({ day, time }, dayDate)}
            </span>
          )}
          {remind !== undefined && (
            <span className={part}>
              <Icon path={ICONS.bell} className="size-3.5" />
              {remindLabel(remind)}
            </span>
          )}
          {repeat && (
            <span className={part}>
              <Icon path={ICONS.repeat} className="size-3.5" />
              {repeatLabel(repeat)}
            </span>
          )}
          {tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
          {listTitle && (
            <span className={part}>
              <ListMark kind="list" color={null} />
              {listTitle}
            </span>
          )}
        </div>
      </div>
      {difficulty && <DifficultyMark difficulty={difficulty} />}
    </div>
  );
}

/** Быстрый ввод: поле, где можно попробовать, и примеры по одной теме. Здесь ничего не создаётся. */
export function GuideScreen() {
  const { pointsMode } = useToday().state.prefs;
  const { parse, lists } = useParse();
  const [text, setText] = useState(guideExample);
  const [kind, setKind] = useState<MarkKind>("day");
  const sections = quickGuide(hasPoints(pointsMode));
  const { note, examples } = sections.find((section) => section.kind === kind) ?? sections[0];
  const quick = parse(text);

  return (
    <>
      <p className="text-muted">
        {t(
          "Пиши задачу обычными словами. Срок, время и список встанут сами, а из названия эти слова уйдут.",
        )}
      </p>
      <div className="flex flex-col gap-2">
        <h3 className="group-title px-4">{t("Попробуй")}</h3>
        <div className="card flex flex-col gap-1 px-4 py-3">
          <div className="relative isolate border-b border-foreground/10 pb-1">
            <div className="relative isolate">
              <QuickMarks text={text} marks={quick.marks} />
              <textarea
                aria-label={t("Попробуй")}
                aria-describedby="guide-result"
                value={text}
                onChange={(event) => setText(event.target.value.replace(/\n/g, " "))}
                placeholder={t("Напиши задачу")}
                rows={1}
                maxLength={200}
                className="block field-sizing-content w-full resize-none bg-transparent py-1.5 break-words outline-none placeholder:text-muted"
              />
            </div>
          </div>
          <div id="guide-result">
            {text.trim() ? (
              <Result
                quick={quick}
                listTitle={lists.find(({ id }) => id === quick.listId)?.title}
              />
            ) : (
              <p className="flex min-h-14 items-center text-sm text-muted">
                {t("Здесь будет видно, какой получится задача")}
              </p>
            )}
          </div>
        </div>
        <p className="px-4 text-sm text-muted">
          {t(
            "Это проба, задача не создаётся. Узнал лишнее — в новой задаче нажми Backspace сразу после слова.",
          )}
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="group-title px-4">{t("Что можно написать")}</h3>
        <div role="group" aria-label={t("Что можно написать")} className="flex flex-wrap gap-2">
          {sections.map((section) => (
            <button
              key={section.kind}
              type="button"
              aria-pressed={section.kind === kind}
              onClick={() => setKind(section.kind)}
              className="rounded-full bg-foreground/6 px-4 py-2 text-sm font-semibold text-muted transition-colors hover:bg-foreground/10 aria-pressed:bg-primary aria-pressed:text-background pointer-coarse:py-3"
            >
              {section.title}
            </button>
          ))}
        </div>
        <ul className="group-card">
          {examples.map((example) => (
            <li key={example} className="row-line">
              <button
                type="button"
                aria-pressed={example === text}
                onClick={() => setText(example)}
                className="flex min-h-12 w-full items-center gap-3 rounded-control px-3 py-2 text-left transition-colors hover:bg-foreground/5"
              >
                <span className="min-w-0 flex-1">
                  <Example text={example} marks={parse(example).marks} />
                </span>
                {example === text && <Icon path={ICONS.check} className="size-4 text-primary" />}
              </button>
            </li>
          ))}
        </ul>
        <p className="px-4 text-sm text-muted">{note}</p>
        <p className="px-4 text-sm text-muted">
          {t(
            "Адреса вроде google.com в названии и в заметке сами становятся ссылками. В заметке ссылку открывает Cmd или Ctrl с нажатием.",
          )}
        </p>
      </div>
    </>
  );
}
