import { Screen } from "@/components/shell/screen";
import { ProgressSkeleton } from "@/components/shell/skeletons";

export default function ProgressLoading() {
  return (
    <Screen title="Привычки и прогресс" animated={false}>
      <ProgressSkeleton />
    </Screen>
  );
}
