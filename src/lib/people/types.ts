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
  /** Что считают числа ниже: у кого очки выключены, там сделанные задачи. */
  unit: "points" | "tasks";
  /** Сегодня что-то сделал: аватарка горит. */
  active: boolean;
  today: number;
  week: number;
  total: number;
  /** Хороших дней подряд, без очков — дней, когда сделана хоть одна задача. */
  streak: number;
}

/** Друг в совместной привычке. */
export interface Partner extends Person {
  /** Отметил ли сегодня. */
  done: boolean;
  streak: number;
}

export interface HabitInvite {
  habitId: string;
  habit: string;
  from: Person;
}

export interface Together {
  /** Друзья по каждой моей совместной привычке. */
  partners: Record<string, Partner[]>;
  /** Мои привычки, которые делаю с кем-то или куда уже позвал. */
  shared: string[];
  /** Кого я позвал и кто ещё не ответил. */
  waiting: Record<string, string[]>;
  invites: HabitInvite[];
}
