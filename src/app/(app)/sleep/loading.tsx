import { Screen } from "@/components/shell/screen";
import { SleepSkeleton } from "@/components/shell/skeletons";

export default function SleepLoading() {
  return (
    <Screen title="Сон" animated={false}>
      <SleepSkeleton />
    </Screen>
  );
}
