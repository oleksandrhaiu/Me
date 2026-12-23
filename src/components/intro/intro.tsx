"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, type ComponentType } from "react";
import { Modal } from "@/components/modal";
import { useToday } from "@/components/today/today-provider";
import { PHONE, useMedia } from "@/components/use-media";
import { t } from "@/lib/i18n";
import { DAY_GOAL_POINTS } from "@/lib/rules/points";
import { KeysScene, PointsScene, SwipeScene, TypeScene } from "./scenes";
import { introSeen, onIntroChange, setIntroSeen } from "./seen";

/** Заставка идёт 2,7 секунды, знакомство — после неё. */
const AFTER_SPLASH_MS = 3200;
const SOON_MS = 500;

interface Step {
  title: string;
  text: string;
  Scene: ComponentType;
}

function steps(phone: boolean, points: boolean): Step[] {
  return [
    {
      title: t("Пиши обычными словами"),
      text: t("Срок, время и список поставятся сами. Все примеры — в настройках, раздел «Быстрый ввод»."),
      Scene: TypeScene,
    },
    phone
      ? {
          title: t("Смахни задачу"),
          text: t("Вправо — сделано, влево — на завтра. Удержи — откроется меню."),
          Scene: SwipeScene,
        }
      : {
          title: t("Быстрее с клавиатуры"),
          text: t("Shift+Enter открывает заметку к новой задаче. Правый клик по задаче — её меню."),
          Scene: KeysScene,
        },
    ...(points
      ? [
          {
            title: t("Очки открывают игры"),
            text: t(
              "Очки дают задачи, фокус и привычки. {0} очков за день и сон вовремя — и можно играть.",
              DAY_GOAL_POINTS,
            ),
            Scene: PointsScene,
          },
        ]
      : []),
  ];
}

/** Короткое знакомство с живыми примерами: один раз на устройстве, на экране задач. */
export function Intro() {
  const { prefs } = useToday().state;
  const phone = useMedia(PHONE, false);
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (path !== "/") return;
    let timer: ReturnType<typeof setTimeout>;
    const plan = (delay: number) => {
      clearTimeout(timer);
      if (introSeen()) return;
      timer = setTimeout(() => {
        // Уже что-то пишет или открыл окно — не перебиваем, покажем в следующий раз.
        const busy = document.activeElement?.closest("input, textarea, [contenteditable]");
        if (busy || document.querySelector("dialog[open]")) return;
        setIndex(0);
        setOpen(true);
      }, delay);
    };
    plan(document.documentElement.dataset.splash === "off" ? SOON_MS : AFTER_SPLASH_MS);
    const stop = onIntroChange(() => plan(SOON_MS));
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [path]);

  if (!open || path !== "/") return null;
  const all = steps(phone, prefs.pointsMode === "points");
  const step = all[Math.min(index, all.length - 1)];
  const last = index >= all.length - 1;
  const close = () => {
    setOpen(false);
    setIntroSeen(true);
  };
  return (
    <Modal key={step.title} title={step.title} onClose={close}>
      <div className="mt-4 flex flex-col gap-4">
        <step.Scene />
        <p className="min-h-12 text-muted">{step.text}</p>
        <div className="flex items-center gap-2">
          <span
            role="img"
            aria-label={t("Шаг {0} из {1}", index + 1, all.length)}
            className="mr-auto flex gap-1.5"
          >
            {all.map(({ title }, dot) => (
              <span
                key={title}
                className={`size-2 rounded-full ${dot === index ? "bg-primary" : "bg-foreground/15"}`}
              />
            ))}
          </span>
          {!last && (
            <button type="button" onClick={close} className="btn btn-sm">
              {t("Пропустить")}
            </button>
          )}
          <button
            type="button"
            autoFocus
            onClick={last ? close : () => setIndex(index + 1)}
            className="btn btn-primary btn-sm"
          >
            {last ? t("Начать") : t("Дальше")}
          </button>
        </div>
      </div>
    </Modal>
  );
}
