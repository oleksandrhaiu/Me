import { Screen } from "@/components/shell/screen";
import { ListSkeleton } from "@/components/shell/skeletons";

export default function DoneLoading() {
  return (
    <Screen title="Выполненные" animated={false}>
      <ListSkeleton />
    </Screen>
  );
}
