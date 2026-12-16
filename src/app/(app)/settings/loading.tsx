import { Screen } from "@/components/shell/screen";
import { SettingsSkeleton } from "@/components/shell/skeletons";

export default function SettingsLoading() {
  return (
    <Screen title="Правила и настройки" animated={false}>
      <SettingsSkeleton />
    </Screen>
  );
}
