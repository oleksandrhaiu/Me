import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

// Политика одна, на английском: на неё ссылаются SignPath и Google, она открывается без входа.
export const metadata: Metadata = { title: "Privacy policy · Kunzite" };

const UPDATED = "18 December 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold text-foreground">{title}</h2>
      {children}
    </section>
  );
}

const linkStyle = "font-semibold text-foreground underline underline-offset-4 hover:text-primary";

export default function PrivacyPage() {
  return (
    <main
      lang="en"
      className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-5 py-12 leading-relaxed text-muted [&_li]:ml-5 [&_li]:list-disc"
    >
      <header className="flex flex-col gap-4">
        <Link href="/" aria-label="Kunzite" className="self-start">
          <Logo className="text-4xl" />
        </Link>
        <h1 className="text-3xl font-extrabold text-foreground">Privacy policy</h1>
        <p>Last updated: {UPDATED}</p>
      </header>

      <p>
        Kunzite is a website. The Mac and Windows apps are windows that open the same website: they
        collect nothing themselves and only add a timer, system notifications and sign-in through
        your browser.
      </p>

      <Section title="What we store">
        <p>Only what you enter, or what is needed to count points:</p>
        <ul className="flex flex-col gap-1">
          <li>
            your account: email, the name you choose, an optional photo, emoji and “About me”;
          </li>
          <li>
            tasks, lists, notes and their images, habits, sleep check-ins, focus records, game
            sessions, learning maps, settings and the interface language;
          </li>
          <li>friend requests, friendships and blocks;</li>
          <li>push subscriptions, if you turn notifications on.</li>
        </ul>
      </Section>

      <Section title="Who sees it">
        <ul className="flex flex-col gap-1">
          <li>Nobody sees your email.</li>
          <li>Everyone who uses Kunzite can see your name, photo and “About me”.</li>
          <li>Points and streaks are visible only to friends, after both of you accept.</li>
          <li>
            Task and habit names are private. The only exception is a shared habit: its name and
            today’s check-in are visible to the friends who do it with you.
          </li>
        </ul>
        <p>
          There are no ads, no analytics and no tracking. We don’t sell your data or share it with
          anyone.
        </p>
      </Section>

      <Section title="Services we rely on">
        <ul className="flex flex-col gap-1">
          <li>
            <a className={linkStyle} href="https://supabase.com/privacy">
              Supabase
            </a>{" "}
            stores the data and handles sign-in.
          </li>
          <li>
            <a className={linkStyle} href="https://vercel.com/legal/privacy-policy">
              Vercel
            </a>{" "}
            hosts the website.
          </li>
          <li>
            <a className={linkStyle} href="https://policies.google.com/privacy">
              Google
            </a>{" "}
            signs you in, if you choose “Sign in with Google”.
          </li>
          <li>Your browser’s push service delivers notifications, if you turn them on.</li>
          <li>
            Game covers load straight from Steam and Twitch image servers, which see your IP address
            as with any image on the web.
          </li>
          <li>When you import a map from roadmap.sh, our server downloads it from roadmap.sh.</li>
        </ul>
      </Section>

      <Section title="Your control">
        <p>
          You can download all your data and delete your account in Settings. Deleting the account
          erases everything at once, including photos and note images.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions or requests:{" "}
          <a className={linkStyle} href="https://github.com/oleksandrhaiu/Me/issues">
            open an issue on GitHub
          </a>
          . The source code is{" "}
          <a className={linkStyle} href="https://github.com/oleksandrhaiu/Me">
            open
          </a>
          , so you can check all of the above.
        </p>
      </Section>
    </main>
  );
}
