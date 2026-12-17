import { Screen } from "@/components/shell/screen";
import { SettingsSkeleton } from "@/components/shell/skeletons";

export default function SettingsLoading() {
  return (
    <Screen title="Аккаунт" animated={false}>
      <SettingsSkeleton />
    </Screen>
  );
}
