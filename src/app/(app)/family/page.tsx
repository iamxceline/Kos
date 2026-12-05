import type { Metadata } from "next";
import { Avatar, Ornament } from "@/components/ui";
import { getFamilyMembers, getInvitations } from "@/lib/family";
import { friendlyDate } from "@/lib/format";
import { getCurrentProfile } from "@/lib/supabase/server";
import {
  CancelInvitation,
  FindPerson,
  InvitationResponse,
  InviteLinkButton,
  PersonLink,
  RemoveMember,
} from "./family-client";

export const metadata: Metadata = { title: "Family" };

function daysLeft(iso: string | null) {
  if (!iso) return "";
  const days = Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5));
  return days <= 1 ? "expires tomorrow" : `expires in ${days} days`;
}

export default async function FamilyPage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  const [members, { received, sent }] = await Promise.all([getFamilyMembers(), getInvitations(profile.id)]);

  return (
    <div className="px-5 pt-8">
      <p className="eyebrow">Family</p>
      <h1 className="mt-2 text-[2.2rem]">Your family circle</h1>
      <p className="mt-2 text-ink-soft">
        Only the people here can see your recipes, and you can see theirs. Family is whoever you call family.
      </p>

      {received.length > 0 && (
        <section aria-labelledby="waiting" className="mt-8">
          <h2 id="waiting" className="voice text-[1.45rem]">
            Waiting for you
          </h2>
          <ul className="mt-3 space-y-3">
            {received.map((inv) => (
              <li key={inv.id} className="rounded-soft border border-saffron/60 bg-paper p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={inv.sender.display_name} path={inv.sender.avatar_path} size={48} />
                  <p className="leading-snug">
                    <strong>{inv.sender.display_name}</strong>{" "}
                    <span className="text-ink-soft">
                      (@{inv.sender.username}) wants to add you to their family circle.
                    </span>
                    <span className="block text-sm text-ink-soft">{friendlyDate(inv.created_at)}</span>
                  </p>
                </div>
                <InvitationResponse id={inv.id} name={inv.sender.display_name} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="members" className="mt-10">
        <h2 id="members" className="voice text-[1.45rem]">
          {members.length === 0
            ? "No one here yet"
            : `${members.length} ${members.length === 1 ? "person" : "people"} at your table`}
        </h2>
        {members.length === 0 ? (
          <p className="mt-2 text-ink-soft">Invite your first family member below. It starts with one.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
                <PersonLink username={m.username}>
                  <Avatar name={m.display_name} path={m.avatar_path} size={48} />
                </PersonLink>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    <PersonLink username={m.username}>{m.display_name}</PersonLink>
                  </p>
                  <p className="truncate text-sm text-ink-soft">
                    @{m.username} · family since {friendlyDate(m.connected_at).toLowerCase()}
                  </p>
                </div>
                <RemoveMember id={m.id} name={m.display_name} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Ornament className="my-10" />

      <section aria-labelledby="invite">
        <h2 id="invite" className="voice text-[1.45rem]">
          Invite someone
        </h2>
        <p className="mt-2 mb-5 text-ink-soft">
          Already on Kos? Find them by username or email. Not yet? Send them an invitation link — on WhatsApp, by
          SMS or email.
        </p>
        <FindPerson fromName={profile.display_name} />
        <div className="my-6 flex items-center gap-3 text-sm text-ink-soft">
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>
        <InviteLinkButton fromName={profile.display_name} />
      </section>

      {sent.length > 0 && (
        <section aria-labelledby="sent" className="mt-12">
          <h2 id="sent" className="eyebrow">
            Invitations you’ve sent
          </h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {sent.map((inv) => {
              const label = inv.recipient
                ? inv.recipient.display_name
                : inv.recipient_email ?? "Invitation link";
              return (
                <li key={inv.id} className="flex items-center gap-3 py-3">
                  {inv.recipient ? (
                    <Avatar name={inv.recipient.display_name} path={inv.recipient.avatar_path} size={40} />
                  ) : (
                    <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-linen text-ink-soft">
                      ✉
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{label}</p>
                    <p className="truncate text-sm text-ink-soft">
                      {inv.recipient
                        ? `Sent ${friendlyDate(inv.created_at).toLowerCase()}`
                        : `Link · not used yet · ${daysLeft(inv.expires_at)}`}
                    </p>
                  </div>
                  <CancelInvitation id={inv.id} label={`invitation to ${label}`} />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
