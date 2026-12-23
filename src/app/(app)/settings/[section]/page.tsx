import { notFound, redirect } from "next/navigation";
import { loadLanguage } from "@/lib/i18n/server";
import {
  isSettingsSection,
  MOVED_SECTIONS,
  sectionHref,
  sectionTitle,
} from "@/components/settings/sections";
import { SettingsSectionView } from "../section";

export async function generateMetadata({ params }: PageProps<"/settings/[section]">) {
  await loadLanguage();
  const { section } = await params;
  return { title: isSettingsSection(section) ? sectionTitle(section) : undefined };
}

export default async function SettingsSectionPage({ params }: PageProps<"/settings/[section]">) {
  await loadLanguage();
  const { section } = await params;
  if (Object.hasOwn(MOVED_SECTIONS, section)) redirect(sectionHref(MOVED_SECTIONS[section]));
  if (!isSettingsSection(section)) notFound();
  return <SettingsSectionView id={section} />;
}
