"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { StopButton } from "@/components/games/stop-button";
import { SleepNow } from "@/components/sleep/sleep-now";
import { formatCountdown } from "@/components/today/format";
import { SessionReview } from "@/components/today/session-review";
import { useServerNow, useToday } from "@/components/today/today-provider";

/** Только то, что требует внимания сейчас. В остальное время здесь пусто. */
export function NowCards() {
  const { state } = useToday();
  const path = usePathname();

  return (
    <>
      {state.nextSleep.isOpen && state.mode !== "sick" && path !== "/sleep" && <SleepNow />}
      {path !== "/games" && (
        <>
          {state.session && <PlayingCard endsAt={state.session.endsAt} />}
          <SessionReview />
        </>
      )}
    </>
  );
}

function PlayingCard({ endsAt }: { endsAt: string }) {
  const left = Math.max(0, Date.parse(endsAt) - useServerNow());
  return (
    <section aria-label="Идёт игра" className="card flex flex-col gap-3 p-4">
      <Link href="/games" className="flex items-baseline justify-between gap-3 font-bold">
        Идёт игра
        <span className="font-mono text-xl text-glow tabular-nums">{formatCountdown(left)}</span>
      </Link>
      <StopButton />
    </section>
  );
}
