import { t } from "@/lib/i18n";
const DATASETS = [
  {
    name: "days",
    get label() {
      return t("Дни и сон");
    },
  },
  {
    name: "tasks",
    get label() {
      return t("Задачи");
    },
  },
  {
    name: "habits",
    get label() {
      return t("Привычки");
    },
  },
  {
    name: "sessions",
    get label() {
      return t("Игры");
    },
  },
  {
    name: "focus",
    get label() {
      return t("Фокус");
    },
  },
  {
    name: "unlocks",
    get label() {
      return t("Открытия раньше");
    },
  },
];

export function ExportSettings() {
  return (
    <section aria-label={t("Выгрузка данных")} className="flex flex-col gap-2">
      <h3 className="group-title px-4">{t("Скачать данные")}</h3>
      <ul className="card flex flex-wrap gap-2 p-4">
        {DATASETS.map(({ name, label }) => (
          <li key={name}>
            <a href={`/api/export/${name}`} download className="btn btn-sm">
              {label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
