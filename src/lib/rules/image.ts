import { t } from "@/lib/i18n";
import { RuleError } from "./error";

const starts = (bytes: Uint8Array, ...expected: number[]) =>
  expected.every((byte, index) => bytes[index] === byte);

/** Тип картинки по её содержимому: заголовку запроса верить нельзя. */
export function imageType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" {
  if (starts(bytes, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(bytes, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(bytes, 0x52, 0x49, 0x46, 0x46) && starts(bytes.slice(8), 0x57, 0x45, 0x42, 0x50)) {
    return "image/webp";
  }
  throw new RuleError(t("Подойдёт картинка JPEG, PNG или WebP"), 415);
}
