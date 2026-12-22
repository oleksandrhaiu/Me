"use client";

import { useSyncExternalStore } from "react";
import { hasFog } from "@/components/snow/snow";
import { onSnow, setSnow, snowOn } from "@/components/snow/setting";
import { Switch } from "@/components/switch";
import { t } from "@/lib/i18n";
import type { Look, Theme } from "@/lib/rules/appearance";

/** Снег на этом устройстве. Включён — сам начнётся в декабре и кончится с февралём. */
export function SnowSwitch({ look, theme }: { look: Look; theme: Theme }) {
  const live = look === "live";
  const fog = hasFog(look, theme);
  const on = useSyncExternalStore(
    onSnow,
    () => snowOn(live),
    () => live,
  );
  return (
    <Switch
      label={t("Снег зимой")}
      note={
        fog
          ? t("В этой теме вместо снега туман")
          : t("Идёт с декабря по февраль, потом выключится сам. Только на этом устройстве")
      }
      checked={on}
      onChange={setSnow}
    />
  );
}
