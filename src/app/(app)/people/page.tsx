import type { Metadata } from "next";
import { Friends } from "@/components/people/friends";

export const metadata: Metadata = { title: "Друзья" };

export default function FriendsRoute() {
  return <Friends />;
}
