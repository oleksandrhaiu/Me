"use client";

import { useState } from "react";
import { Icon, ICONS } from "@/components/icon";
import { Menu, MenuItem } from "@/components/menu";
import { useToday } from "@/components/today/today-provider";
import type { ReportKind } from "@/lib/people/types";
import { request } from "./remote";

/** «⋯» у записи, комментария и сообщения: удалить своё, пожаловаться на чужое. */
export function MoreMenu({
  kind,
  id,
  onDelete,
}: {
  kind: ReportKind;
  id: string;
  onDelete?: () => void;
}) {
  const { showToast } = useToday();
  const [reported, setReported] = useState(false);

  async function report() {
    const { error } = await request("POST", "/api/reports", { kind, id });
    if (error) return showToast({ id: "report", title: error, tone: "error" });
    setReported(true);
    showToast({ id: "report", title: "Жалоба отправлена" });
  }

  return (
    <Menu label="Действия" trigger={<Icon path={ICONS.more} className="size-4.5 [stroke-width:2.2]" />}>
      {(close) => (
        <>
          {onDelete && (
            <MenuItem
              selected={false}
              onSelect={() => {
                close();
                onDelete();
              }}
            >
              <span className="text-danger">Удалить</span>
            </MenuItem>
          )}
          {!onDelete && (
            <MenuItem
              selected={false}
              disabled={reported}
              onSelect={() => {
                close();
                void report();
              }}
            >
              {reported ? "Жалоба отправлена" : "Пожаловаться"}
            </MenuItem>
          )}
        </>
      )}
    </Menu>
  );
}
