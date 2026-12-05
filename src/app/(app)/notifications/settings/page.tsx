import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { PREFERENCES, type Preference } from "@/lib/preferences";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";
import { PreferenceSwitch } from "./preference-switch";

export const metadata: Metadata = { title: "Notification settings" };

export default async function NotificationSettingsPage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("notification_preferences").select("*").eq("user_id", profile.id).maybeSingle();
  const current = (data ?? {}) as Partial<Record<Preference, boolean>>;

  return (
    <div className="px-5 pt-4">
      <Link href="/notifications" className="inline-flex min-h-11 items-center gap-2 text-[0.95rem] text-ink-soft hover:text-ink">
        <ArrowLeftIcon size={20} /> Notifications
      </Link>
      <h1 className="mt-4 text-[2.2rem]">Notification settings</h1>
      <p className="mt-2 text-ink-soft">Choose what Kos tells you about. Changes save straight away.</p>
      <ul className="mt-8 divide-y divide-line border-y border-line">
        {PREFERENCES.map((p) => (
          <li key={p.key}>
            <PreferenceSwitch name={p.key} label={p.label} hint={p.hint} on={current[p.key] ?? true} />
          </li>
        ))}
      </ul>
    </div>
  );
}
