import { notFound } from "next/navigation";
import { loadLanguage } from "@/lib/i18n/server";
import { isSettingsSection, sectionTitle } from "@/components/settings/sections";
import { SettingsSectionView } from "../section";

export async function generateMetadata({ params }: PageProps<"/settings/[section]">) {
  await loadLanguage();
  const { section } = await params;
  return { title: isSettingsSection(section) ? sectionTitle(section) : undefined };
}

export default async function SettingsSectionPage({ params }: PageProps<"/settings/[section]">) {
  await loadLanguage();
  const { section } = await params;
  if (!isSettingsSection(section)) notFound();
  return <SettingsSectionView id={section} />;
}
