import type { Metadata } from "next";
import { Chats } from "@/components/people/chats";

export const metadata: Metadata = { title: "Сообщения" };

export default function ChatsRoute() {
  return <Chats />;
}
