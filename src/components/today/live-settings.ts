"use client";

import { useEffect, useRef } from "react";
import { browserClient } from "@/lib/supabase/client";

/**
 * Настройки поменяли на другом устройстве — эта вкладка узнаёт сразу и перечитывает день:
 * тема, меню и остальное встают без перезагрузки. Приходит только своя строка (RLS).
 */
export function useLiveSettings(refresh: (row: { points_mode?: string }) => void) {
  // Подписка одна на вкладку, даже если refresh пересоздают.
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  }, [refresh]);
  useEffect(() => {
    const db = browserClient();
    const channel = db
      .channel("settings")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "settings" }, (payload) =>
        latest.current(payload.new as { points_mode?: string }),
      )
      .subscribe();
    return () => {
      void db.removeChannel(channel);
    };
  }, []);
}
