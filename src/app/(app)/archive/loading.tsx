import { Screen } from "@/components/shell/screen";
import { ListSkeleton } from "@/components/shell/skeletons";

export default function ArchiveLoading() {
  return (
    <Screen title="Архив" animated={false}>
      <ListSkeleton />
    </Screen>
  );
}
