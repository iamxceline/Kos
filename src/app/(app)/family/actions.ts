"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type FoundPerson = {
  id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  relationship: "self" | "family" | "invited" | "invited_you" | "none";
};

export type FindState = {
  query?: string;
  person?: FoundPerson;
  notFound?: boolean;
  /** For an email address with no account yet: an invitation link to send them. */
  link?: string;
  message?: string;
  error?: string;
};

async function siteOrigin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function friendly(error: { message: string } | null) {
  if (!error) return undefined;
  // Errors raised by Kos's own database functions are written for people.
  return /^[A-Z][^_]*$/.test(error.message) ? error.message : "Something went wrong. Please try again.";
}

function refreshAll() {
  revalidatePath("/", "layout");
}

/** Look someone up by exact @username or email address. */
export async function findPerson(_prev: FindState, formData: FormData): Promise<FindState> {
  const query = String(formData.get("query") ?? "").trim();
  if (!query) return { error: "Type a username or an email address." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("find_person", { p_query: query });
  if (error) return { query, error: friendly(error) };

  const person = (data as FoundPerson[] | null)?.[0];
  if (person) return { query, person };
  return { query, notFound: true };
}

/** Invite someone who has a Kos account. */
export async function sendInvitation(_prev: FindState, formData: FormData): Promise<FindState> {
  const id = String(formData.get("person_id") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_invitation", { p_recipient: id });
  if (error) return { error: friendly(error) };
  refreshAll();
  const name = String(formData.get("display_name") ?? "They");
  if (data === "connected") return { message: `You and ${name} are now family.` };
  if (data === "already_family") return { message: `${name} is already in your family circle.` };
  return { message: `Invitation sent to ${name}. They’ll see it when they next open Kos.` };
}

/** Invite an email address that isn't on Kos yet: makes a link tied to that address. */
export async function inviteEmail(_prev: FindState, formData: FormData): Promise<FindState> {
  const email = String(formData.get("email") ?? "").trim();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_by_email", { p_email: email });
  if (error) return { error: friendly(error) };
  refreshAll();
  const result = data as { result: string; token?: string };
  if (result.result === "link" && result.token) {
    return { link: `${await siteOrigin()}/invite/${result.token}`, query: email };
  }
  return { message: result.result === "connected" ? "You’re now family." : "Invitation sent." };
}

/** A single-use invitation link to send by WhatsApp, SMS or email. */
export async function createInviteLink(): Promise<{ link?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_invite_link", {});
  if (error) return { error: friendly(error) };
  refreshAll();
  return { link: `${await siteOrigin()}/invite/${data}` };
}

export async function acceptInvitation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_invitation: id });
  refreshAll();
  return { error: friendly(error) };
}

export async function declineInvitation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("decline_invitation", { p_invitation: id });
  refreshAll();
  return { error: friendly(error) };
}

export async function cancelInvitation(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_invitation", { p_invitation: id });
  refreshAll();
  return { error: friendly(error) };
}

export async function removeFamilyMember(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_connection", { p_other: id });
  refreshAll();
  return { error: friendly(error) };
}
