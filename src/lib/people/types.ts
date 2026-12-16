import type { Difficulty } from "@/lib/rules/points";

export interface Person {
  id: string;
  name: string;
  emoji: string | null;
}

export interface Profile extends Person {
  bio: string | null;
  blocked: boolean;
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

export interface Chat {
  peer: Person;
  text: string;
  shared: boolean;
  mine: boolean;
  createdAt: string;
  unread: number;
}

export interface Message {
  id: string;
  mine: boolean;
  text: string;
  share: Share | null;
  createdAt: string;
  read: boolean;
}

export type ReportKind = "post" | "comment" | "message";
