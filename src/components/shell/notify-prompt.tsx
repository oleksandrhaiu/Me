"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon, ICONS } from "@/components/icon";
import { introSeen, onIntroChange } from "@/components/intro/seen";
import { usePrefs } from "@/components/settings/prefs-settings";
import { useToday } from "@/components/today/today-provider";
import { t } from "@/lib/i18n";
import { enablePush, pushStatus, syncPush } from "@/lib/push/client";
import { DockItem } from "./dock";

const ASKED = "me:notify-asked";

/**
 * Предложение включить напоминания: один раз на устройстве, на экране задач, когда задачи уже есть.
 * Без него устройство никто не подключает, и слать уведомления некуда. Здесь же — время плана на день.
 */
export function NotifyPrompt() {
  const { state, showToast } = useToday();
  const { prefs, change } = usePrefs();
  const [offered, setOffered] = useState(false);
  const [pending, setPending] = useState(false);
  const [time, setTime] = useState(prefs.notify.dailyAt);
  const path = usePathname();
  // Сначала знакомство, потом вопрос об уведомлениях.
  const introduced = useSyncExternalStore(onIntroChange, introSeen, () => false);

  useEffect(() => {
    syncPush().catch((error) => console.error("Устройство не сверено", error));
    if (localStorage.getItem(ASKED)) return;
    pushStatus()
      .then((status) => setOffered(status === "off" || status === "app"))
      .catch(() => undefined);
  }, []);

  function close() {
    localStorage.setItem(ASKED, "1");
    setOffered(false);
  }

  async function enable() {
    setPending(true);
    try {
      const on = await enablePush();
      close();
      if (!on) {
        return showToast({
          id: "push",
          title: t("Уведомления запрещены. Разреши их в настройках браузера или телефона."),
          tone: "error",
        });
      }
      await change({ notify: { ...prefs.notify, daily: true, dailyAt: time } });
      showToast({ id: "push", title: t("Готово, уведомления включены") });
    } catch (error) {
      console.error(error);
      showToast({
        id: "push",
        title: t("Не получилось. Проверь сеть и попробуй ещё раз"),
        tone: "error",
      });
    } finally {
      setPending(false);
    }
  }

  // Открыто окно отметки сна — там своя плашка, две сразу не показываем.
  const shown =
    offered && introduced && path === "/" && state.tasks.length > 0 && !state.nextSleep.isOpen;
  return (
    <DockItem order="notify" quiet>
      <AnimatePresence>
        {shown && (
          <motion.aside
            aria-label={t("Напоминания")}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            className="pointer-events-auto flex w-80 max-w-full flex-col gap-3 rounded-card border border-foreground/10 bg-raised p-4 shadow-2xl shadow-shade/60"
          >
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary"
              >
                <Icon path={ICONS.bell} className="size-5" />
              </span>
              <span>
                <span className="block font-bold">{t("Включить напоминания?")}</span>
                <span className="mt-0.5 block text-sm text-muted">
                  {t("О задачах и привычках, а утром — что на сегодня и что просрочено")}
                </span>
              </span>
            </div>
            <label className="flex items-center justify-between gap-3 text-sm font-semibold">
              {t("Когда присылать план")}
              <input
                type="time"
                value={time}
                onChange={(event) => event.target.value && setTime(event.target.value)}
                className="field w-auto py-2 tabular-nums"
              />
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={close} className="btn btn-sm flex-1">
                {t("Не сейчас")}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => void enable()}
                className="btn btn-primary btn-sm flex-1"
              >
                {t("Включить")}
              </button>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </DockItem>
  );
}
