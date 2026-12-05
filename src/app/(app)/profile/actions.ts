"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";

export type ProfileInput = {
  display_name: string;
  username: string;
  bio: string;
  /** New avatar path, null to remove, undefined to keep. */
  avatar_path?: string | null;
};

export type ProfileResult = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Partial<Record<"display_name" | "username" | "bio", string>>;
};

export async function updateProfile(input: ProfileInput): Promise<ProfileResult> {
  const me = await getCurrentProfile();
  if (!me) return { error: "Please log in again." };

  const display_name = input.display_name.trim();
  const username = input.username.trim().replace(/^@/, "").toLowerCase();
  const bio = input.bio.trim();
  const fieldErrors: ProfileResult["fieldErrors"] = {};
  if (!display_name) fieldErrors.display_name = "Tell us what your family calls you.";
  if (display_name.length > 60) fieldErrors.display_name = "Please keep it under 60 characters.";
  if (!/^[a-z0-9_.]{3,30}$/.test(username))
    fieldErrors.username = "3–30 characters: lowercase letters, numbers, dots or underscores.";
  if (bio.length > 280) fieldErrors.bio = "Please keep it under 280 characters.";
  if (Object.keys(fieldErrors).length) return { fieldErrors };

  const supabase = await createClient();
  if (username !== me.username) {
    const { data: available } = await supabase.rpc("username_available", { p_username: username });
    if (!available) return { fieldErrors: { username: "That username is taken. Try another?" } };
  }

  const update: Record<string, string | null> = { display_name, username, bio: bio || null };
  if (input.avatar_path !== undefined) update.avatar_path = input.avatar_path;

  const { error } = await supabase.from("profiles").update(update).eq("id", me.id);
  if (error) {
    if (error.code === "23505") return { fieldErrors: { username: "That username is taken. Try another?" } };
    return { error: "We couldn’t save your changes. Please try again." };
  }

  // Tidy up the old photo once the new one is saved.
  if (input.avatar_path !== undefined && me.avatar_path && me.avatar_path !== input.avatar_path) {
    await supabase.storage.from("avatars").remove([me.avatar_path]);
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
