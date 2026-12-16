const DATASETS = [
  { name: "days", label: "Дни и сон" },
  { name: "tasks", label: "Задачи" },
  { name: "habits", label: "Привычки" },
  { name: "sessions", label: "Игры" },
  { name: "focus", label: "Фокус" },
  { name: "urges", label: "Тяга" },
  { name: "unlocks", label: "Разблокировки" },
];

export function ExportSettings() {
  return (
    <section aria-label="Выгрузка данных" className="card flex flex-col gap-4 p-6">
      <h2 className="text-lg font-bold">Мои данные в CSV</h2>
      <ul className="flex flex-wrap gap-2">
        {DATASETS.map(({ name, label }) => (
          <li key={name}>
            <a
              href={`/api/export/${name}`}
              download
              className="btn block"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
