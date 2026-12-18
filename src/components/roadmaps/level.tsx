import { t } from "@/lib/i18n";
import { Icon } from "@/components/icon";
import type { RoadmapLevel } from "@/lib/rules/roadmaps";

const LOOK: Record<RoadmapLevel, { label: string; icon: string; color: string }> = {
  core: {
    get label() {
      return t("Важно");
    },
    icon: "m8 3 1.5 3.3 3.5.4-2.6 2.4.7 3.5L8 10.9l-3.1 1.7.7-3.5L3 6.7l3.5-.4L8 3Z",
    color: "bg-amber",
  },
  later: {
    get label() {
      return t("Можно позже");
    },
    icon: "M8 4v8M4 8h8",
    color: "bg-primary",
  },
  optional: {
    get label() {
      return t("По желанию");
    },
    icon: "M5.8 6.2a2.2 2.2 0 1 1 3.2 2c-.7.4-1 .8-1 1.5M8 12h.01",
    color: "bg-muted",
  },
};

export const levelLabel = (level: RoadmapLevel) => LOOK[level].label;

export function LevelBadge({ level, className = "" }: { level: RoadmapLevel; className?: string }) {
  return (
    <span
      aria-hidden
      className={`grid size-5 shrink-0 place-items-center rounded-full text-background ${LOOK[level].color} ${className}`}
    >
      <Icon path={LOOK[level].icon} className="size-3.5 [stroke-width:2]" />
    </span>
  );
}
