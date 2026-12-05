"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { Avatar, Button, Field, FormMessage, buttonClass } from "@/components/ui";
import {
  acceptInvitation,
  cancelInvitation,
  createInviteLink,
  declineInvitation,
  findPerson,
  inviteEmail,
  removeFamilyMember,
  sendInvitation,
  type FindState,
  type FoundPerson as FoundPersonType,
} from "./actions";

/* ---------- Share an invitation link ---------- */

function inviteMessage(fromName: string, link: string) {
  return `${fromName} has invited you to their family circle on Kos — a private home for our family’s recipes. Join here: ${link}`;
}

export function ShareLink({ link, fromName }: { link: string; fromName: string }) {
  const [copied, setCopied] = useState(false);
  const message = inviteMessage(fromName, link);

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join me on Kos", text: message });
        return;
      } catch {
        // Cancelled or unsupported: fall through to copying.
      }
    }
    await copy();
  }

  async function copy() {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <div className="mt-4 rounded-soft border border-line bg-paper p-4">
      <p className="text-sm font-semibold text-ink">Your invitation link</p>
      <p className="mt-1 text-sm text-ink-soft">Works once, for one person, for 30 days.</p>
      <p className="mt-3 break-all rounded-soft bg-linen px-3 py-2 font-mono text-[0.85rem] text-ink">{link}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={share} className="flex-1">
          Share link
        </Button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("secondary", "flex-1")}
        >
          WhatsApp
        </a>
        <Button type="button" variant="secondary" onClick={copy} className="flex-1">
          {copied ? "Copied ✓" : "Copy"}
        </Button>
      </div>
      <p aria-live="polite" className="sr-only">
        {copied ? "Link copied" : ""}
      </p>
    </div>
  );
}

export function InviteLinkButton({ fromName }: { fromName: string }) {
  const [state, setState] = useState<{ link?: string; error?: string }>({});
  const [pending, start] = useTransition();

  return (
    <div>
      {!state.link && (
        <Button
          type="button"
          variant="secondary"
          className="w-full"
          disabled={pending}
          onClick={() => start(async () => setState(await createInviteLink()))}
        >
          {pending ? "Making your link…" : "Create an invitation link"}
        </Button>
      )}
      {state.error && <FormMessage>{state.error}</FormMessage>}
      {state.link && <ShareLink link={state.link} fromName={fromName} />}
    </div>
  );
}

/* ---------- Find someone and invite them ---------- */

const RELATIONSHIP_NOTE: Record<string, string> = {
  self: "That’s you!",
  family: "Already in your family circle.",
  invited: "Invitation sent — waiting for them to accept.",
  invited_you: "They’ve invited you. Accept their invitation above.",
};

function PersonResult({ person }: { person: FoundPersonType }) {
  const [sent, send, sending] = useActionState<FindState, FormData>(sendInvitation, {});
  return (
    <>
      <div className="flex items-center gap-3 rounded-soft border border-line bg-paper p-4">
        <Avatar name={person.display_name} path={person.avatar_path} size={48} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{person.display_name}</p>
          <p className="truncate text-sm text-ink-soft">@{person.username}</p>
          {person.relationship !== "none" && (
            <p className="mt-1 text-sm text-olive">{RELATIONSHIP_NOTE[person.relationship]}</p>
          )}
        </div>
        {person.relationship === "none" && !sent.message && (
          <form action={send}>
            <input type="hidden" name="person_id" value={person.id} />
            <input type="hidden" name="display_name" value={person.display_name} />
            <Button type="submit" disabled={sending}>
              {sending ? "Sending…" : "Invite"}
            </Button>
          </form>
        )}
      </div>
      {sent.message && <div className="mt-3"><FormMessage tone="info">{sent.message}</FormMessage></div>}
      {sent.error && <div className="mt-3"><FormMessage>{sent.error}</FormMessage></div>}
    </>
  );
}

function EmailInvite({ email, fromName }: { email: string; fromName: string }) {
  const [emailed, inviteByEmail, emailing] = useActionState<FindState, FormData>(inviteEmail, {});
  if (emailed.link) return <ShareLink link={emailed.link} fromName={fromName} />;
  if (emailed.message) return <FormMessage tone="info">{emailed.message}</FormMessage>;
  return (
    <div className="rounded-soft border border-line bg-paper p-4">
      <p className="font-semibold break-all">{email} isn’t on Kos yet.</p>
      <p className="mt-1 text-ink-soft">
        Make an invitation link and send it to them. When they join with this email, your invitation will be
        waiting.
      </p>
      <form action={inviteByEmail} className="mt-4">
        <input type="hidden" name="email" value={email} />
        <Button type="submit" disabled={emailing} className="w-full">
          {emailing ? "Making your link…" : "Make their invitation link"}
        </Button>
      </form>
      {emailed.error && <div className="mt-3"><FormMessage>{emailed.error}</FormMessage></div>}
    </div>
  );
}

export function FindPerson({ fromName }: { fromName: string }) {
  const [found, find, finding] = useActionState<FindState, FormData>(findPerson, {});
  const looksLikeEmail = !!found.query && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(found.query);

  return (
    <div>
      <form action={find} className="flex items-end gap-2" role="search">
        <div className="flex-1">
          <Field
            id="find"
            name="query"
            label="Username or email"
            placeholder="@auntyceline or name@email.com"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            defaultValue={found.query}
          />
        </div>
        <Button type="submit" disabled={finding} className="shrink-0">
          {finding ? "Looking…" : "Find"}
        </Button>
      </form>

      <div aria-live="polite" className="mt-4">
        {found.error && <FormMessage>{found.error}</FormMessage>}
        {found.person && <PersonResult key={found.person.id} person={found.person} />}
        {found.notFound && !looksLikeEmail && (
          <FormMessage tone="info">
            No one on Kos has that username. Check the spelling, try their email, or send them an invitation link.
          </FormMessage>
        )}
        {found.notFound && looksLikeEmail && found.query && (
          <EmailInvite key={found.query} email={found.query} fromName={fromName} />
        )}
      </div>
    </div>
  );
}

/* ---------- Small action buttons ---------- */

function useAction(action: () => Promise<{ error?: string }>) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return {
    pending,
    error,
    run: () =>
      start(async () => {
        const result = await action();
        setError(result.error);
      }),
  };
}

export function InvitationResponse({ id, name }: { id: string; name: string }) {
  const accept = useAction(() => acceptInvitation(id));
  const decline = useAction(() => declineInvitation(id));
  const busy = accept.pending || decline.pending;
  return (
    <div className="mt-3">
      <div className="flex gap-2">
        <Button type="button" onClick={accept.run} disabled={busy} className="flex-1" aria-label={`Accept ${name}’s invitation`}>
          {accept.pending ? "Accepting…" : "Accept"}
        </Button>
        <Button type="button" variant="secondary" onClick={decline.run} disabled={busy} className="flex-1" aria-label={`Decline ${name}’s invitation`}>
          {decline.pending ? "…" : "Not now"}
        </Button>
      </div>
      {(accept.error || decline.error) && <div className="mt-2"><FormMessage>{accept.error || decline.error}</FormMessage></div>}
    </div>
  );
}

export function CancelInvitation({ id, label }: { id: string; label: string }) {
  const cancel = useAction(() => cancelInvitation(id));
  return (
    <button
      type="button"
      onClick={cancel.run}
      disabled={cancel.pending}
      className="min-h-11 shrink-0 px-2 text-[0.95rem] font-semibold text-paprika underline-offset-4 hover:underline"
      aria-label={`Cancel ${label}`}
    >
      {cancel.pending ? "Cancelling…" : "Cancel"}
    </button>
  );
}

export function RemoveMember({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const remove = useAction(() => removeFamilyMember(id));

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-11 shrink-0 px-2 text-[0.9rem] text-ink-soft underline-offset-4 hover:text-paprika hover:underline"
      >
        Remove<span className="sr-only"> {name}</span>
      </button>
    );
  }
  return (
    <div className="mt-3 w-full rounded-soft border-l-[3px] border-paprika bg-paprika/[0.06] p-4" role="alertdialog" aria-label={`Remove ${name}?`}>
      <p className="text-[0.95rem]">
        Remove <strong>{name}</strong> from your family circle? You’ll stop seeing each other’s recipes. You can
        invite them again later.
      </p>
      <div className="mt-3 flex gap-2">
        <Button type="button" onClick={remove.run} disabled={remove.pending} className="flex-1">
          {remove.pending ? "Removing…" : `Yes, remove`}
        </Button>
        <Button type="button" variant="secondary" onClick={() => setConfirming(false)} className="flex-1" autoFocus>
          Keep
        </Button>
      </div>
      {remove.error && <div className="mt-2"><FormMessage>{remove.error}</FormMessage></div>}
    </div>
  );
}

export function PersonLink({ username, children }: { username: string; children: React.ReactNode }) {
  return (
    <Link href={`/people/${username}`} className="hover:text-paprika">
      {children}
    </Link>
  );
}
