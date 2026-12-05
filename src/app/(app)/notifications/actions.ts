"use server";

import { revalidatePath } from "next/cache";
import { PREFERENCE_KEYS, type Preference } from "@/lib/preferences";
import { createClient } from "@/lib/supabase/server";

/** Marks everything as read once the person has seen their notifications. */
export async function markAllRead() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return;
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("recipient_id", data.user.id)
    .is("read_at", null);
  revalidatePath("/", "layout");
}

export async function setPreference(key: Preference, on: boolean): Promise<{ error?: string }> {
  if (!PREFERENCE_KEYS.includes(key)) return { error: "Unknown setting." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };
  const { data, error } = await supabase
    .from("notification_preferences")
    .update({ [key]: on })
    .eq("user_id", auth.user.id)
    .select("user_id");
  if (error || !data?.length) return { error: "We couldn’t save that. Please try again." };
  revalidatePath("/notifications/settings");
  return {};
}
