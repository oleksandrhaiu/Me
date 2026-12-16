"use client";

import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { withEmoji } from "@/components/today/lists";
import { useToday } from "@/components/today/today-provider";
import type { ShareRequest } from "@/lib/people/types";
import { useShare } from "./share-dialog";

/** Чем можно поделиться прямо из ленты. */
export function ShareMenu() {
  const { state } = useToday();
  const share = useShare();
  const done = state.tasks.filter((task) => task.done && !task.archived && task.day === state.dayDate);
  const groups: { title: string; items: { label: string; item: ShareRequest }[] }[] = [
    {
      title: "Сегодня",
      items: [
        { label: "Итог дня", item: { kind: "day" } },
        ...(done.length > 0
          ? [{ label: "Все сделанные дела", item: { kind: "done", day: state.dayDate } as const }]
          : []),
      ],
    },
    {
      title: "Сделанное дело",
      items: done.map(({ id, title }) => ({ label: title, item: { kind: "task", id } })),
    },
    {
      title: "Привычка",
      items: state.habits.map(({ id, name }) => ({ label: name, item: { kind: "habit", id } })),
    },
    {
      title: "Список",
      items: state.lists.map((list) => ({ label: withEmoji(list), item: { kind: "list", id: list.id } })),
    },
  ];

  return (
    <Menu label="Поделиться" trigger={<Icon path={ICONS.plus} className="size-5" />} wide>
      {(close) => (
        <div className="max-h-80 overflow-y-auto overscroll-contain">
          {groups
            .filter(({ items }) => items.length > 0)
            .map(({ title, items }) => (
              <div key={title} role="group" aria-label={title} className="flex flex-col pb-1">
                <p aria-hidden className="px-3 pt-2 pb-1 text-xs font-bold text-muted">
                  {title}
                </p>
                {items.map(({ label, item }, index) => (
                  <MenuItem
                    key={index}
                    selected={false}
                    onSelect={() => {
                      close();
                      share(item);
                    }}
                  >
                    <span className="min-w-0 truncate">{label}</span>
                  </MenuItem>
                ))}
              </div>
            ))}
        </div>
      )}
    </Menu>
  );
}
