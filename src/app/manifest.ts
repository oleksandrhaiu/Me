import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import type { MetadataRoute } from "next";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const language = await loadLanguage();
  enterLanguage(language);
  return {
    id: "/",
    name: "Gloria",
    short_name: "Gloria",
    description: t("Сначала дисциплина — потом дофамин"),
    lang: language.locale,
    start_url: "/",
    display: "standalone",
    background_color: "#0e1318",
    theme_color: "#0e1318",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
