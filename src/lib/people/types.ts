export interface Person {
  id: string;
  name: string;
  emoji: string | null;
  /** Путь к фото в хранилище. */
  photo: string | null;
}

export interface Profile extends Person {
  bio: string | null;
  blocked: boolean;
  friend: FriendStatus;
}

/** sent — заявка от тебя, received — тебе. */
export type FriendStatus = "friends" | "sent" | "received" | "none";

export interface Friend extends Person {
  friend: FriendStatus;
}

/** Строка таблицы друзей. */
export interface Standing extends Person {
  me: boolean;
  week: number;
  total: number;
  /** Хороших дней подряд. */
  streak: number;
}
