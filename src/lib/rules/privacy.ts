/** Что видят друзья. */
export const FRIEND_KEYS = ["tasks", "habits", "points", "activity"] as const;
/** Что видят все остальные: фото с «О себе» и самого человека в поиске. Это решает база (shows). */
export const PUBLIC_KEYS = ["profile", "search"] as const;
export type PrivacyKey = (typeof FRIEND_KEYS)[number] | (typeof PUBLIC_KEYS)[number];
/** true — видно. */
export type Privacy = Record<PrivacyKey, boolean>;

export const DEFAULT_PRIVACY: Privacy = {
  tasks: true,
  habits: true,
  points: true,
  activity: true,
  profile: true,
  search: true,
};

/** Из базы или запроса. Незнакомое и неверное пропускает. */
export function readPrivacy(value: unknown): Partial<Privacy> {
  if (typeof value !== "object" || value === null) return {};
  const row = value as Record<string, unknown>;
  const found: Partial<Privacy> = {};
  for (const key of [...FRIEND_KEYS, ...PUBLIC_KEYS]) {
    const on = row[key];
    if (typeof on === "boolean") found[key] = on;
  }
  return found;
}

export const privacyOf = (value: unknown): Privacy => ({
  ...DEFAULT_PRIVACY,
  ...readPrivacy(value),
});

/** Что видно смотрящему: себе — всё, другу — что человек не закрыл. */
export const visibleTo = (viewer: string, person: string, privacy: unknown): Privacy =>
  viewer === person ? DEFAULT_PRIVACY : privacyOf(privacy);
