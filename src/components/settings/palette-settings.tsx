"use client";

import { useEffect, useRef, useState } from "react";
import { applyNow } from "@/components/appearance";
import { Segments } from "@/components/segments";
import { t } from "@/lib/i18n";
import { type Colors, type Palette, PALETTES, type Role } from "@/lib/rules/palette";
import { SettingGroup, SettingRow } from "./group";
import { usePrefs } from "./prefs-settings";

/** Цвет тянут мышью: в аккаунт уходит последний, когда рука остановилась. */
const PAUSE_MS = 400;

const PALETTE_NAMES: Record<Palette, () => string> = {
  bright: () => t("Яркие"),
  calm: () => t("Спокойные"),
  theme: () => t("В цвет темы"),
};

const GROUPS: { title: () => string; roles: [role: Role, name: () => string][] }[] = [
  { title: () => t("Выполнено"), roles: [["done", () => t("Галочки и отметки")]] },
  {
    title: () => t("Приоритеты"),
    roles: [
      ["high", () => t("Высокий")],
      ["mid", () => t("Средний")],
      ["low", () => t("Низкий")],
    ],
  },
  {
    title: () => t("Очки"),
    roles: [
      ["pts-light", () => t("Вполсилы")],
      ["pts-easy", () => t("Лёгкое")],
      ["pts-medium", () => t("Среднее")],
      ["pts-hard", () => t("Сложное")],
    ],
  },
  {
    title: () => t("Сроки"),
    roles: [
      ["late", () => t("Просрочено")],
      ["today", () => t("Сегодня")],
    ],
  },
  { title: () => t("Серии"), roles: [["streak", () => t("Дни подряд")]] },
];

/** Набор цветов одним нажатием и свой цвет для каждой роли. */
export function PaletteSettings() {
  const { prefs, change } = usePrefs();
  // Пока цвет тянут, он живёт здесь и на экране, а в аккаунт уходит после паузы.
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
  /** Набор меняет всё сразу, поэтому свои цвета сбрасывает: иначе он сработал бы наполовину. */
  function reset(palette: Palette) {
    clearTimeout(timer.current);
    setDraft(null);
    applyNow({ palette, colors: {} });
    void change({ palette, colors: {} });
  }
  const own = Object.keys(colors).length > 0;

  return (
    <SettingGroup title={t("Цвета")}>
      <div className="row-line p-3">
        <Segments
          label={t("Цвета")}
          options={PALETTES.map((key) => ({ key, label: PALETTE_NAMES[key]() }))}
          value={prefs.palette}
          onChange={reset}
        />
      </div>
      {GROUPS.map(({ title, roles }) => (
        <SettingRow key={title()} title={title()}>
          <div className="flex gap-1">
            {roles.map(([role, name]) => (
              <Swatch
                key={role}
                role={role}
                label={`${title()}: ${name()}`}
                own={colors[role]}
                onPick={(color) => pick(role, color)}
              />
            ))}
          </div>
        </SettingRow>
      ))}
      {own && (
        <SettingRow title={t("Есть свои цвета")}>
          <button type="button" onClick={() => reset(prefs.palette)} className="btn btn-sm">
            {t("Сбросить")}
          </button>
        </SettingRow>
      )}
    </SettingGroup>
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

function Swatch({
  role,
  label,
  own,
  onPick,
}: {
  role: Role;
  label: string;
  own?: string;
  onPick: (color: string) => void;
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
      title={label}
      onPointerDown={sync}
      className="relative grid size-9 cursor-pointer place-items-center rounded-full transition-colors hover:bg-foreground/10 pointer-coarse:size-11"
    >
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
        className="absolute inset-0 cursor-pointer opacity-0"
      />
    </label>
  );
}
