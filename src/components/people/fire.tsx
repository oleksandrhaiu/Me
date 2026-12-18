import type { ReactNode } from "react";
import type { Standing } from "@/lib/people/types";

/** Столько хороших дней подряд — и огонь фиолетовый. */
export const HOT_STREAK = 7;

export type Fire = "hot" | "warm" | null;

/** Сегодня что-то сделал — горит, держит режим неделю подряд — горит фиолетовым. */
export const fireOf = ({ today, streak }: Pick<Standing, "today" | "streak">): Fire =>
  today <= 0 ? null : streak >= HOT_STREAK ? "hot" : "warm";

/** Кольцо огня вокруг аватарки: тёплый градиент со свечением, у недели подряд — фиолетовый. */
export function FireRing({ fire, children }: { fire: Fire; children: ReactNode }) {
  return (
    <span
      className={`flex shrink-0 rounded-full p-[2px] ${
        fire === "hot"
          ? "bg-[conic-gradient(from_200deg,#7c3aed,#c084fc,#f0abfc,#9d6bff,#7c3aed)] shadow-[0_0_10px_-1px_#a855f7]"
          : fire === "warm"
            ? "bg-[conic-gradient(from_200deg,#f97316,#fbbf24,#fb7185,#f97316)] shadow-[0_0_9px_-2px_#fb923c]"
            : ""
      }`}
    >
      {/* Подложка: аватарка полупрозрачная, огонь не должен просвечивать сквозь неё. */}
      <span className="flex rounded-full bg-background p-px">{children}</span>
    </span>
  );
}
