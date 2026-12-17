import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito, Outfit } from "next/font/google";
import { APP_NAME } from "@/components/brand/logo";
import { Splash } from "@/components/brand/splash";
import { Orbs } from "@/components/orbs";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "cyrillic"] });
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic"],
});
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], weight: "600" });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  description: "Дела, привычки, сон и игры в балансе",
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "black-translucent" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#14111a",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ru"
      // Метку «заставку уже видели» ставит скрипт до React.
      suppressHydrationWarning
      className={`${nunito.variable} ${jetbrainsMono.variable} ${outfit.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <Splash />
        <Orbs />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
