import { Screen } from "@/components/shell/screen";
import { CardsSkeleton } from "@/components/shell/skeletons";

export default function SettingsLoading() {
  return (
    <Screen title="Аккаунт" animated={false}>
      <CardsSkeleton heights={[["h-72", "h-32"], ["h-64", "h-56"]]} />
    </Screen>
  );
}
