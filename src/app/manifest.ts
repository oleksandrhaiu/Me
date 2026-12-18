import { t } from "@/lib/i18n";
import { enterLanguage, loadLanguage } from "@/lib/i18n/server";
import type { MetadataRoute } from "next";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const language = await loadLanguage();
  enterLanguage(language);
  return {
    id: "/",
    name: "Kunzite",
    short_name: "Kunzite",
    description: t("Сначала дисциплина — потом дофамин"),
    lang: language.locale,
    start_url: "/",
    display: "standalone",
    background_color: "#14111a",
    theme_color: "#14111a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
