import type { Metadata } from "next";
import { FindPeople } from "@/components/people/find";

export const metadata: Metadata = { title: "Найти людей" };

export default function FindRoute() {
  return <FindPeople />;
}
