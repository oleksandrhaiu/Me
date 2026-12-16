/** Почему не удалось поставить новый пароль. */
export function passwordError(code: string | undefined): string {
  if (code === "same_password") return "Новый пароль совпадает со старым";
  if (code === "weak_password") return "Слишком простой пароль";
  return "Не получилось сменить пароль";
}
