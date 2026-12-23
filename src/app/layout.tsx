import { cookies } from "next/headers";
import {
  DEFAULT_THEME,
  findTheme,
  isTheme,
  modeOf,
  type Theme,
  THEME_COOKIE,
} from "@/lib/rules/appearance";
import { iconHref } from "@/lib/rules/app-icon";
import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Noto_Color_Emoji, Nunito, Outfit } from "next/font/google";
import { APP_NAME } from "@/components/brand/logo";
import { Splash } from "@/components/brand/splash";
import { LanguageProvider } from "@/components/language-provider";
import { AppearanceScript } from "@/components/appearance";
import { Orbs } from "@/components/orbs";
import { ThemeStyle } from "@/components/theme-style";
import { Tips } from "@/components/tips";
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
// Смайлики для Windows и Android: системные там грубые. На Mac и iPhone раньше в списке шрифтов
// стоят родные Apple, так что Noto там не скачивается. Браузер берёт только нужные куски шрифта.
const emoji = Noto_Color_Emoji({
  variable: "--font-emoji",
  subsets: ["emoji"],
  weight: "400",
  preload: false,
  adjustFontFallback: false,
});

export async function generateMetadata(): Promise<Metadata> {
  await loadLanguage();
  return {
    title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
    get description() {
      return t("Задачи, привычки, сон и игры в балансе");
    },
    appleWebApp: {
      capable: true,
      title: APP_NAME,
      // Прозрачная строка пишет белым: на светлой теме часов не было бы видно.
      statusBarStyle: modeOf(await savedTheme()) === "light" ? "default" : "black-translucent",
    },
    icons: {
      icon: [
        { url: "/icons/mark.svg", type: "image/svg+xml" },
        { url: "/icons/mark-48.png", type: "image/png", sizes: "48x48" },
      ],
      apple: iconHref(await savedTheme()),
    },
  };
}

/** Тема, которую это устройство видело последней. */
async function savedTheme(): Promise<Theme> {
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return isTheme(theme) ? theme : DEFAULT_THEME;
}

export async function generateViewport(): Promise<Viewport> {
  return { themeColor: findTheme(await savedTheme()).background, viewportFit: "cover" };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const language = await loadLanguage();
  return (
    <html
      lang={language.locale}
      // Метку «заставку уже видели», вид и тему ставят скрипты до React.
      suppressHydrationWarning
      className={`${nunito.variable} ${jetbrainsMono.variable} ${outfit.variable} ${emoji.variable} h-full antialiased`}
    >
      <body className="min-h-full font-sans">
        <ThemeStyle />
        <AppearanceScript />
        <LanguageProvider language={language}>
          <Splash />
          <Orbs />
          {children}
          <ServiceWorker />
          <Tips />
        </LanguageProvider>
      </body>
    </html>
  );
}
