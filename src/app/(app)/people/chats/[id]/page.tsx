import type { Metadata } from "next";
import { ChatScreen } from "@/components/people/chat";

export const metadata: Metadata = { title: "Сообщения" };

export default async function ChatRoute({ params }: PageProps<"/people/chats/[id]">) {
  const { id } = await params;
  return <ChatScreen key={id} id={id} />;
}
