import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito, Outfit } from "next/font/google";
import { APP_NAME } from "@/components/brand/logo";
import { Splash } from "@/components/brand/splash";
import { LanguageProvider } from "@/components/language-provider";
import { AppearanceScript } from "@/components/appearance";
import { Orbs } from "@/components/orbs";
import { ServiceWorker } from "@/components/service-worker";
import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "cyrillic"] });
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic"],
});
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: "600" });

export async function generateMetadata(): Promise<Metadata> {
  await loadLanguage();
  return {
    title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
    get description() {
      return t(t("Дела, привычки, сон и игры в балансе"));
    },
    appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = {
  themeColor: "#14111a",
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = await loadLanguage();
  return (
    <html
      lang={language.locale}
      // Метку «заставку уже видели», вид и тему ставят скрипты до React.
      suppressHydrationWarning
      className={`${nunito.variable} ${jetbrainsMono.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <AppearanceScript />
        <LanguageProvider language={language}>
          <Splash />
          <Orbs />
          {children}
          <ServiceWorker />
        </LanguageProvider>
      </body>
    </html>
  );
}
