import { Screen } from "@/components/shell/screen";
import { CardsSkeleton } from "@/components/shell/skeletons";

export default function SleepLoading() {
  return (
    <Screen title="Сон" animated={false}>
      <CardsSkeleton heights={[["h-22", "h-96"], ["h-88", "h-32"]]} />
    </Screen>
  );
}
