import { notFound } from "next/navigation";
import { BackHead, Screen } from "@/components/shell/screen";
import { guides } from "@/components/sleep/guides";
import { t } from "@/lib/i18n";
import { loadLanguage } from "@/lib/i18n/server";

const find = (slug: string) => guides().find((guide) => guide.slug === slug);

export async function generateMetadata({ params }: PageProps<"/sleep/guides/[slug]">) {
  await loadLanguage();
  return { title: find((await params).slug)?.title };
}

export default async function GuidePage({ params }: PageProps<"/sleep/guides/[slug]">) {
  await loadLanguage();
  const guide = find((await params).slug);
  if (!guide) notFound();

  return (
    <Screen
      title={guide.title}
      head={<BackHead href="/sleep" to={t("Сон")} title={guide.title} />}
      narrow
    >
      <p className="text-lg text-muted">{guide.about}</p>
      <ol className="flex flex-col gap-7">
        {guide.steps.map(({ title, text }, index) => (
          <li key={title} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
            <span aria-hidden className="text-lg font-extrabold text-primary tabular-nums">
              {index + 1}
            </span>
            <div>
              <h2 className="section-title">{title}</h2>
              <p className="mt-1 max-w-prose leading-relaxed text-foreground/80">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="border-t border-foreground/8 pt-5 text-sm text-muted">
        {t("Источники:")}{" "}
        {guide.sources.map(({ name, url }, index) => (
          <span key={url}>
            {index > 0 && ", "}
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 hover:text-foreground"
            >
              {name}
            </a>
          </span>
        ))}
        <span className="mt-2 block">{t("Это общие советы, а не замена врачу.")}</span>
      </p>
    </Screen>
  );
}
