import type { Difficulty } from "@/lib/rules/points";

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

interface SharedTask {
  title: string;
  difficulty: Difficulty;
}

/** Снимок того, чем человек поделился. Собирает его сервер, заметок в нём нет. */
export type Share =
  | { kind: "day"; day: string; points: number; focusMinutes: number; streak: number }
  | ({ kind: "task"; points: number } & SharedTask)
  | { kind: "habit"; name: string; streak: number }
  | { kind: "done"; day: string; tasks: SharedTask[] }
  | {
      kind: "list";
      title: string;
      emoji: string | null;
      /** parent — место главного дела в этом же списке. */
      tasks: (SharedTask & { parent: number | null })[];
    };

/** Чем поделиться: клиент называет только вид и номер, содержимое берёт сервер. */
export type ShareRequest =
  | { kind: "day" }
  | { kind: "task" | "habit" | "list"; id: string }
  | { kind: "done"; day: string };

export interface Post {
  id: string;
  author: Person;
  text: string;
  share: Share | null;
  createdAt: string;
  /** Скрыта по жалобам, видит её только автор. */
  hidden: boolean;
  likes: number;
  liked: boolean;
  comments: number;
}

export interface Comment {
  id: string;
  author: Person;
  text: string;
  createdAt: string;
}

/** sent — заявка от тебя, received — тебе. */
export type FriendStatus = "friends" | "sent" | "received" | "none";

export interface Friend extends Person {
  friend: FriendStatus;
}

export interface Rating {
  /** Участвует ли смотрящий. */
  joined: boolean;
  rows: (Person & { place: number; points: number; streak: number })[];
  streaks: (Person & { kind: "slots" | "sleep"; days: number })[];
}

export type ReportKind = "post" | "comment";
