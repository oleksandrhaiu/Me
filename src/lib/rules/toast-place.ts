/**
 * Где на телефоне встаёт всплывающее сообщение — решает его смысл. На компьютере все справа снизу.
 * top — важное: ошибка, напоминание, таймер. thumb — под пальцем, рядом с «+»: есть кнопка.
 * inline — мелочь о задаче, которая на экране: пишем прямо у неё.
 */
export type ToastPlace = "top" | "thumb" | "inline";

export function toastPlace(toast: {
  tone?: "error";
  notice?: boolean;
  undo?: unknown;
  open?: unknown;
  taskId?: string;
}): ToastPlace {
  if (toast.tone === "error" || toast.notice) return "top";
  if (toast.undo || toast.open) return "thumb";
  return toast.taskId ? "inline" : "thumb";
}
