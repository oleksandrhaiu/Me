import { t } from "@/lib/i18n";
import { requireUserId, respond } from "@/lib/api";
import { exportCsv, isDataset } from "@/lib/progress/export";
import { RuleError } from "@/lib/rules/error";

export async function GET(_request: Request, { params }: RouteContext<"/api/export/[dataset]">) {
  return respond(async () => {
    const { dataset } = await params;
    if (!isDataset(dataset)) throw new RuleError(t("Не найдено"), 404);
    const csv = await exportCsv(await requireUserId(), dataset);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="me-${dataset}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
