import type { ReactNode } from "react";

/** Группа настроек: тихая подпись, строки на общей подложке и пояснение под ней. */
export function SettingGroup({
  title,
  note,
  children,
}: {
  title?: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      {title && <h3 className="group-title px-4">{title}</h3>}
      <div className="group-card">{children}</div>
      {note && <p className="px-4 text-sm text-muted">{note}</p>}
    </div>
  );
}

/** Строка настройки: название и пояснение слева, управление справа. Не влезло — уходит ниже. */
export function SettingRow({
  title,
  note,
  field = false,
  children,
}: {
  title: ReactNode;
  note?: ReactNode;
  /** Внутри поле ввода: нажатие на название ставит в него курсор. */
  field?: boolean;
  children: ReactNode;
}) {
  const Tag = field ? "label" : "div";
  return (
    <Tag className="row-line flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-3 py-2">
      <span className="min-w-0 flex-[1_1_8rem]">
        <span className="block font-semibold">{title}</span>
        {note && <span className="mt-0.5 block text-sm text-muted">{note}</span>}
      </span>
      {children}
    </Tag>
  );
}
