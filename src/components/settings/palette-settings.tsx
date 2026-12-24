"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { applyNow } from "@/components/appearance";
import { Icon, ICONS } from "@/components/icon";
import { Segments } from "@/components/segments";
import { Check } from "@/components/today/check";
import { DIFFICULTY, PointsMark } from "@/components/today/difficulty";
import { StreakBadge } from "@/components/today/habit-check";
import { PRIORITY_CHECK } from "@/components/today/task-row";
import { t } from "@/lib/i18n";
import {
  type Colors,
  type Palette,
  DEFAULT_PALETTE,
  PALETTES,
  type Role,
} from "@/lib/rules/palette";
import { type Difficulty, REWARD } from "@/lib/rules/points";
import { Unfold } from "@/components/unfold";
import { SettingGroup, SettingRow } from "./group";
import { usePrefs } from "./prefs-settings";
import { hasPoints } from "@/lib/rules/prefs";

/** Цвет тянут мышью: в аккаунт уходит последний, когда рука остановилась. */
const PAUSE_MS = 400;

const PALETTE_NAMES: Record<Palette, () => string> = {
  bright: () => t("Яркие"),
  calm: () => t("Спокойные"),
  theme: () => t("В цвет темы"),
};

/** Вид задачи в списке: по нему видно, где стоит цвет. */
const priority = (level: 1 | 2 | 3) => (
  <Check done={false} round small tone={PRIORITY_CHECK[level]} />
);
const points = (key: Exclude<Difficulty, "none">) => (
  <PointsMark points={REWARD[key].bonus} tone={DIFFICULTY[key].tone} small />
);

interface RoleRow {
  role: Role;
  name: () => string;
  /** Сам предмет, который красится, а не просто кружок цвета. */
  sample: () => ReactNode;
}
const GROUPS: { title: () => string; points?: true; rows: RoleRow[] }[] = [
  {
    title: () => t("Приоритеты"),
    rows: [
      { role: "high", name: () => t("Высокий"), sample: () => priority(3) },
      { role: "mid", name: () => t("Средний"), sample: () => priority(2) },
      { role: "low", name: () => t("Низкий"), sample: () => priority(1) },
    ],
  },
  {
    title: () => t("Выполнено"),
    rows: [
      {
        role: "done",
        name: () => t("Галочки и отметки"),
        sample: () => <Check done round small />,
      },
    ],
  },
  {
    title: () => t("Очки"),
    points: true,
    rows: [
      { role: "pts-light", name: () => t("Вполсилы"), sample: () => points("light") },
      { role: "pts-easy", name: () => t("Лёгкое"), sample: () => points("easy") },
      { role: "pts-medium", name: () => t("Среднее"), sample: () => points("medium") },
      { role: "pts-hard", name: () => t("Сложное"), sample: () => points("hard") },
    ],
  },
  {
    title: () => t("Сроки"),
    rows: [
      {
        role: "late",
        name: () => t("Просрочено"),
        sample: () => <Icon path={ICONS.calendar} className="size-4.5 text-late" />,
      },
      {
        role: "today",
        name: () => t("Сегодня"),
        sample: () => <Icon path={ICONS.calendar} className="size-4.5 text-today" />,
      },
    ],
  },
  {
    title: () => t("Серии"),
    rows: [
      {
        role: "streak",
        name: () => t("Дни подряд"),
        sample: () => <StreakBadge streak={7} label={t("Дни подряд")} />,
      },
    ],
  },
];

/** Набор цветов одним нажатием и свой цвет для каждой роли. */
export function PaletteSettings() {
  const { prefs, change } = usePrefs();
  // Пока цвет тянут, он живёт здесь и на экране, а в аккаунт уходит после паузы.
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Colors | null>(null);
  const colors = draft ?? prefs.colors;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function pick(role: Role, color: string) {
    const next = { ...colors, [role]: color };
    setDraft(next);
    applyNow({ colors: next });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void change({ colors: next }).then(() => setDraft(null));
    }, PAUSE_MS);
  }
  /** Один цвет — снова из набора, остальные свои остаются. */
  function clear(role: Role) {
    const next = { ...colors };
    delete next[role];
    clearTimeout(timer.current);
    setDraft(next);
    applyNow({ colors: next });
    void change({ colors: next }).then(() => setDraft(null));
  }
  /** Набор меняет всё сразу, поэтому свои цвета сбрасывает: иначе он сработал бы наполовину. */
  function reset(palette: Palette) {
    clearTimeout(timer.current);
    setDraft(null);
    applyNow({ palette, colors: {} });
    void change({ palette, colors: {} });
  }
  const changed = prefs.palette !== DEFAULT_PALETTE || Object.keys(colors).length > 0;

  return (
    <>
      <SettingGroup title={t("Цвета")}>
        <div className="row-line p-3">
          <Segments
            label={t("Цвета")}
            options={PALETTES.map((key) => ({ key, label: PALETTE_NAMES[key]() }))}
            value={prefs.palette}
            onChange={reset}
          />
        </div>
        {changed && (
          <SettingRow title={t("Цвета по умолчанию")}>
            <button type="button" onClick={() => reset(DEFAULT_PALETTE)} className="btn btn-sm">
              {t("Вернуть")}
            </button>
          </SettingRow>
        )}
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-control px-3 text-left font-semibold transition-colors hover:bg-foreground/5"
        >
          {t("Настроить каждый цвет")}
          <Icon
            path={ICONS.next}
            className={`size-3.5 text-muted transition-transform duration-200 ${open ? "-rotate-90" : "rotate-90"}`}
          />
        </button>
      </SettingGroup>
      <Unfold show={open} gap={24}>
        <div className="flex flex-col gap-6">
          {GROUPS.filter((group) => !group.points || hasPoints(prefs.pointsMode)).map((group) => (
            <SettingGroup key={group.title()} title={group.title()}>
              {group.rows.map(({ role, name, sample }) => (
                <ColorRow
                  key={role}
                  role={role}
                  name={name()}
                  label={`${group.title()}: ${name()}`}
                  sample={sample()}
                  own={colors[role]}
                  onPick={(color) => pick(role, color)}
                  onClear={() => clear(role)}
                />
              ))}
            </SettingGroup>
          ))}
        </div>
      </Unfold>
    </>
  );
}

/** Цвет с экрана в #rrggbb: другого поле выбора не понимает. */
function hexOf(css: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = css;
  draw.fillRect(0, 0, 1, 1);
  const [r, g, b] = draw.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
}

/** Одна строка — один цвет: слева то, что он красит, справа сам цвет. Нажать можно на всю строку. */
function ColorRow({
  role,
  name,
  label,
  sample,
  own,
  onPick,
  onClear,
}: {
  role: Role;
  name: string;
  label: string;
  sample: ReactNode;
  own?: string;
  onPick: (color: string) => void;
  onClear: () => void;
}) {
  const dot = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  /** Выбор начинается с цвета, который сейчас на экране. */
  const sync = () => {
    if (!dot.current || !input.current) return;
    input.current.value = own ?? hexOf(getComputedStyle(dot.current).backgroundColor);
  };
  return (
    <label
      onPointerDown={sync}
      className="row-line relative flex min-h-12 cursor-pointer items-center gap-3 rounded-control px-3 transition-colors hover:bg-foreground/5"
    >
      <span aria-hidden className="grid w-7 shrink-0 place-items-center">
        {sample}
      </span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      {/* Поверх поля цвета: оно занимает всю строку. */}
      {own && (
        <button
          type="button"
          aria-label={t("Сбросить: {0}", label)}
          onClick={onClear}
          className="btn btn-sm relative z-10"
        >
          {t("Сбросить")}
        </button>
      )}
      <span
        ref={dot}
        aria-hidden
        style={{ backgroundColor: `var(--color-${role})` }}
        className={`size-6 rounded-full ${own ? "ring-2 ring-foreground ring-offset-2 ring-offset-background" : ""}`}
      />
      <input
        ref={input}
        type="color"
        aria-label={label}
        defaultValue={own ?? "#888888"}
        onFocus={sync}
        onInput={(event) => onPick(event.currentTarget.value)}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}
