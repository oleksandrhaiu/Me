import { useToday } from "@/components/today/today-provider";

/** «14:05» для сегодняшнего, «3 мар., 14:05» для остального. */
export function useWhen(): (iso: string) => string {
  const { state, now } = useToday();
  const { timeZone } = state;
  return (iso) => {
    const at = new Date(iso);
    const day = (date: Date) => date.toLocaleDateString("ru", { timeZone });
    return new Intl.DateTimeFormat("ru", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      ...(day(at) !== day(new Date(now())) && { day: "numeric", month: "short" }),
    }).format(at);
  };
}
