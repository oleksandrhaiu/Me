import { Screen } from "@/components/shell/screen";
import { SleepSky } from "@/components/sleep/sleep-hero";
import { SleepSkeleton } from "@/components/shell/skeletons";

export default function SleepLoading() {
  return (
    <Screen title="Сон" head={null} backdrop={<SleepSky />} animated={false}>
      <SleepSkeleton />
    </Screen>
  );
}
