"use client";

import { useSyncExternalStore } from "react";
import { onSnow, setSnow, snowOn } from "@/components/ambient/snow";
import { Switch } from "@/components/switch";
import { t } from "@/lib/i18n";

/** Снег на этом устройстве. Включён — сам начнётся в декабре и кончится с февралём. */
export function SnowSwitch({ live }: { live: boolean }) {
  const on = useSyncExternalStore(
    onSnow,
    () => snowOn(live),
    () => live,
  );
  return (
    <Switch
      label={t("Снег зимой")}
      note={t("Идёт с декабря по февраль, потом выключится сам. Только на этом устройстве")}
      checked={on}
      onChange={setSnow}
    />
  );
}
