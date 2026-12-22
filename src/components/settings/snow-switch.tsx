"use client";

import { useSyncExternalStore } from "react";
import { Segments } from "@/components/segments";
import { hasFog } from "@/components/snow/snow";
import { onSnow, setSnow, snowLevel } from "@/components/snow/setting";
import { t } from "@/lib/i18n";
import type { Look, Theme } from "@/lib/rules/appearance";
import { SNOW_LEVELS, type SnowLevel } from "@/lib/rules/snow";
import { SettingRow } from "./group";

const LEVEL_NAMES: Record<SnowLevel, () => string> = {
  off: () => t("Нет"),
  faint: () => t("Чуть-чуть"),
  fine: () => t("Мелкий"),
  light: () => t("Редкий"),
};

/** Сколько снега на этом устройстве. Начнётся в декабре и кончится с февралём сам, выбор видно сразу. */
export function SnowSwitch({ look, theme }: { look: Look; theme: Theme }) {
  const live = look === "live";
  const level = useSyncExternalStore(
    onSnow,
    () => snowLevel(live),
    (): SnowLevel => (live ? "light" : "off"),
  );
  return (
    <SettingRow
      title={t("Снег зимой")}
      note={
        hasFog(look, theme)
          ? t("В этой теме вместо снега туман")
          : t("Идёт с декабря по февраль, потом выключится сам. Только на этом устройстве")
      }
    >
      <Segments
        label={t("Снег зимой")}
        options={SNOW_LEVELS.map((key) => ({ key, label: LEVEL_NAMES[key]() }))}
        value={level}
        onChange={setSnow}
        className="max-sm:w-full max-sm:[&>button]:px-2"
      />
    </SettingRow>
  );
}
