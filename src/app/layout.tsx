import type { Metadata, Viewport } from "next";
import { Caveat, JetBrains_Mono, Nunito } from "next/font/google";
import { Orbs } from "@/components/orbs";
import { ServiceWorker } from "@/components/service-worker";
import "./globals.css";

const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin", "cyrillic"] });
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin", "cyrillic"],
});
const caveat = Caveat({ variable: "--font-caveat", subsets: ["latin"], weight: "700" });

export const metadata: Metadata = {
  title: { default: "Me", template: "%s · Me" },
  description: "Дела, привычки, сон и игры в балансе",
  appleWebApp: { capable: true, title: "Me", statusBarStyle: "black-translucent" },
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
      className={`${nunito.variable} ${jetbrainsMono.variable} ${caveat.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <Orbs />
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
