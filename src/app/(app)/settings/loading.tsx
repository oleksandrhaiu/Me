import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import { SettingsSkeleton } from "@/components/shell/skeletons";

export default function SettingsLoading() {
  return (
    <Screen title="Настройки" head={<MeTabs />} animated={false}>
      <SettingsSkeleton />
    </Screen>
  );
}
