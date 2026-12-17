import { Screen } from "@/components/shell/screen";
import { HeroSkeleton } from "@/components/shell/skeletons";

export default function SleepLoading() {
  return (
    <Screen title="Сон" animated={false}>
      <HeroSkeleton />
    </Screen>
  );
}
