"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  error?: string;
  fieldErrors?: Partial<Record<"display_name" | "username" | "email" | "password", string>>;
  info?: string;
  values?: Record<string, string>;
};

/** Only allow redirects back into Kos itself. */
function safeNext(value: FormDataEntryValue | null) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function signUp(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const display_name = String(formData.get("display_name") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim().replace(/^@/, "").toLowerCase();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));
  const values = { display_name, username, email };

  const fieldErrors: AuthState["fieldErrors"] = {};
  if (!display_name) fieldErrors.display_name = "Tell us what your family calls you.";
  else if (display_name.length > 60) fieldErrors.display_name = "Please keep it under 60 characters.";
  if (!/^[a-z0-9_.]{3,30}$/.test(username))
    fieldErrors.username = "3–30 characters: lowercase letters, numbers, dots or underscores.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fieldErrors.email = "Please enter a valid email address.";
  if (password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  const supabase = await createClient();
  const { data: available } = await supabase.rpc("username_available", { p_username: username });
  if (!available) return { fieldErrors: { username: "That username is taken. Try another?" }, values };

  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: { display_name, username },
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });

  if (error) {
    if (/registered|exists/i.test(error.message))
      return { fieldErrors: { email: "There's already an account with this email. Try logging in." }, values };
    return { error: "We couldn't create your account just now. Please try again.", values };
  }

  if (!data.session) {
    return { info: `Almost there. We've sent a link to ${email} — open it to finish joining Kos.` };
  }

  redirect(next);
}

export async function logIn(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(formData.get("next"));

  if (!email || !password) return { error: "Please enter your email and password.", values: { email } };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/confirm/i.test(error.message))
      return { error: "Please open the link we emailed you first, then log in.", values: { email } };
    return { error: "That email and password don't match. Please try again.", values: { email } };
  }

  redirect(next);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/welcome");
}
