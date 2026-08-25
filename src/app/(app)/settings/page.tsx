import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { usageSummary } from "@/lib/ai";
import { getPreferences } from "@/features/settings/service";
import { Settings } from "@/features/settings/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await auth();
  const userId = session!.user.id;
  const [prefs, usage] = await Promise.all([getPreferences(userId), usageSummary(userId)]);
  return <Settings prefs={prefs} usage={usage} />;
}
