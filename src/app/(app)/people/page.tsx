import { pageTitle } from "@/lib/i18n/server";
import { Friends } from "@/components/people/friends";

export const generateMetadata = pageTitle("Друзья");

export default function FriendsRoute() {
  return <Friends />;
}
