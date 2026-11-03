/** Действие запрещено правилами. Текст показывается пользователю. */
export class RuleError extends Error {
  constructor(
    message: string,
    readonly status: number = 409,
    readonly details: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
