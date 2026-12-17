import { MeTabs } from "@/components/shell/me-tabs";
import { Screen } from "@/components/shell/screen";
import { ProgressSkeleton } from "@/components/shell/skeletons";

export default function ProgressLoading() {
  return (
    <Screen title="Прогресс" head={<MeTabs />} animated={false}>
      <ProgressSkeleton />
    </Screen>
  );
}
