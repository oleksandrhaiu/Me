import { MIN_SLOTS } from "@/lib/rules/gate";
import type { TodayState } from "@/lib/today/types";

function hint({ gate, sleep, tasks }: TodayState): string {
  const open = tasks.items.filter((task) => !task.done).length;
  switch (gate.status) {
    case "UNLOCKED":
      return "Сон в порядке, задачи закрыты. Ты это заслужил";
    case "PENALTY":
      return "Сон сорвался, поэтому сегодня короткий сеанс";
    case "LOCKED_SLEEP":
      return sleep.status === "failed"
        ? "Сон сорвался, сегодня без игр"
        : "Сначала отметь подъём";
    case "LOCKED_TASKS":
      if (tasks.items.length >= MIN_SLOTS) return `Осталось закрыть задач: ${open}`;
      return tasks.canEdit
        ? `Запланируй минимум ${MIN_SLOTS} задачи`
        : `До фиксации списка не набралось ${MIN_SLOTS} задач`;
  }
}

export function GateBanner({ state }: { state: TodayState }) {
  const { status, limitMinutes } = state.gate;
  const locked = status === "LOCKED_SLEEP" || status === "LOCKED_TASKS";
  const tone = locked ? "text-danger" : status === "PENALTY" ? "text-glow" : "text-success";

  return (
    <section aria-label="Игровой шлюз" className="card relative overflow-hidden p-6">
      <div
        aria-hidden
        className={`absolute -top-16 -right-12 size-48 rounded-full bg-current opacity-15 blur-3xl ${tone}`}
      />
      <p className={`text-sm font-bold ${tone}`}>
        {locked ? "Шлюз закрыт" : status === "PENALTY" ? "Штрафной режим" : "Шлюз открыт"}
      </p>
      <p className="mt-1 font-mono text-5xl font-bold tabular-nums">
        {limitMinutes}
        <span className="ml-2 font-sans text-lg text-muted">мин</span>
      </p>
      <p className="mt-3 text-muted">{hint(state)}</p>
    </section>
  );
}
