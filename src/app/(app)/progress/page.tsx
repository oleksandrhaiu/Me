import { HabitCatalog } from "@/components/progress/habit-catalog";

export default function ProgressPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Привычки и прогресс</h1>
      <HabitCatalog />
    </div>
  );
}
