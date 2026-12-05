import "server-only";
import type { Person } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

export type FamilyMember = Person & { connected_at: string; bio: string | null };
export type ReceivedInvitation = { id: string; created_at: string; sender: Person };
export type SentInvitation = {
  id: string;
  created_at: string;
  expires_at: string | null;
  recipient: Person | null;
  recipient_email: string | null;
};

const PERSON = "id, username, display_name, avatar_path";

export async function getFamilyMembers(): Promise<FamilyMember[]> {
  const supabase = await createClient();
  const { data: links } = await supabase
    .from("family_members")
    .select("member_id, connected_at")
    .order("connected_at", { ascending: true });
  if (!links?.length) return [];
  const { data: people } = await supabase
    .from("profiles")
    .select(`${PERSON}, bio`)
    .in("id", links.map((l) => l.member_id));
  const byId = new Map((people ?? []).map((p) => [p.id, p]));
  return links
    .map((l) => {
      const p = byId.get(l.member_id);
      return p ? { ...p, connected_at: l.connected_at } : null;
    })
    .filter((m): m is FamilyMember => m !== null)
    .sort((a, b) => a.display_name.localeCompare(b.display_name));
}

export async function getInvitations(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("invitations")
    .select(
      `id, created_at, expires_at, recipient_email, sender_id, recipient_id,
       sender:profiles!invitations_sender_id_fkey(${PERSON}),
       recipient:profiles!invitations_recipient_id_fkey(${PERSON})`,
    )
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  type Row = {
    id: string;
    created_at: string;
    expires_at: string | null;
    recipient_email: string | null;
    sender_id: string;
    recipient_id: string | null;
    sender: Person | null;
    recipient: Person | null;
  };
  const rows = (data ?? []) as unknown as Row[];
  const now = Date.now();

  const received: ReceivedInvitation[] = rows
    .filter((r) => r.recipient_id === userId && r.sender)
    .map((r) => ({ id: r.id, created_at: r.created_at, sender: r.sender! }));

  const sent: SentInvitation[] = rows
    .filter((r) => r.sender_id === userId)
    .filter((r) => !r.expires_at || new Date(r.expires_at).getTime() > now)
    .map((r) => ({
      id: r.id,
      created_at: r.created_at,
      expires_at: r.expires_at,
      recipient: r.recipient,
      recipient_email: r.recipient_email,
    }));

  return { received, sent };
}
