import { plural } from "@/lib/i18n";

/** «12 дней». */
export const formatDays = (days: number) => plural(days, "день|дня|дней");
