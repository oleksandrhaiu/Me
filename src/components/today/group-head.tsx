"use client";

import { Icon, ICONS } from "@/components/icon";
import { MenuItem } from "@/components/menu";
import { t } from "@/lib/i18n";
import { canHideGroup, type GroupKey } from "./lists";
import { HEAD_ACTION, MenuLink, MoreMenu } from "./more-menu";
import { useToday } from "./today-provider";
import { useSidebar } from "./use-sidebar";

/** Заголовок группы в колонке: нажал — свернул, под мышью — «⋯» и «+». */
export function GroupHead({
  group,
  title,
  closed,
  onToggle,
  onAdd,
}: {
  group: GroupKey;
  title: string;
  closed: boolean;
  onToggle: () => void;
  onAdd?: () => void;
}) {
  const { state, showToast, hideToast } = useToday();
  const { setGroupHidden } = useSidebar();

  function hide() {
    setGroupHidden(group, true);
    showToast({
      id: "hidden",
      title: t("Скрыто: {0}", title),
      body: t("Вернуть — в настройках"),
      undo: () => {
        hideToast("hidden");
        setGroupHidden(group, false);
      },
    });
  }

  return (
    <div className="group/head mt-7 mb-1 flex h-7 items-center pr-1 pl-3 pointer-coarse:h-11">
      <h2 className="min-w-0 flex-1">
        <button
          type="button"
          aria-expanded={!closed}
          onClick={onToggle}
          className="flex w-full items-center gap-1 text-left text-xs font-semibold text-muted transition-colors hover:text-foreground pointer-coarse:h-11"
        >
          {title}
          <Icon
            path={ICONS.next}
            className={`size-3 transition ${closed ? "" : "rotate-90 pointer-fine:opacity-0 pointer-fine:group-hover/head:opacity-100"}`}
          />
        </button>
      </h2>
      <MoreMenu title={title}>
        {(close) => (
          <>
            {onAdd && (
              <MenuItem
                selected={false}
                onSelect={() => {
                  close();
                  onAdd();
                }}
              >
                <Icon path={ICONS.plus} className="size-4.5 text-muted" />
                {t("Новый список")}
              </MenuItem>
            )}
            <MenuLink href="/settings/tasks#tabs" icon={ICONS.settings} onClick={close}>
              {t("Настроить")}
            </MenuLink>
            {canHideGroup(group, state) && (
              <MenuItem
                selected={false}
                onSelect={() => {
                  close();
                  hide();
                }}
              >
                <Icon path={ICONS.hide} className="size-4.5 text-muted" />
                {t("Скрыть")}
              </MenuItem>
            )}
          </>
        )}
      </MoreMenu>
      {onAdd && (
        <button
          type="button"
          aria-label={t("Добавить список или папку")}
          title={t("Добавить список или папку")}
          onClick={onAdd}
          className={HEAD_ACTION}
        >
          <Icon path={ICONS.plus} className="size-3.5" />
        </button>
      )}
    </div>
  );
}
