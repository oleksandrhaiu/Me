const DATASETS = [
  { name: "days", label: "Дни и сон" },
  { name: "tasks", label: "Задачи" },
  { name: "habits", label: "Привычки" },
  { name: "sessions", label: "Игры" },
  { name: "focus", label: "Фокус" },
  { name: "unlocks", label: "Открытия раньше" },
];

export function ExportSettings() {
  return (
    <section aria-label="Выгрузка данных" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Скачать данные</h2>
      <ul className="flex flex-wrap gap-2">
        {DATASETS.map(({ name, label }) => (
          <li key={name}>
            <a
              href={`/api/export/${name}`}
              download
              className="btn block px-3 text-sm"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
