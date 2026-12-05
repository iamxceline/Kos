import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Avatar, Button, ButtonLink, FormMessage, Ornament, Wordmark } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "You’re invited" };

async function acceptLink(token: string) {
  "use server";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invite_link", { p_token: token });
  if (error) redirect(`/invite/${encodeURIComponent(token)}?error=1`);
  redirect(`/people/${data}?welcome=1`);
}

async function Invitation({ params, searchParams }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const { error } = await searchParams;
  const supabase = await createClient();
  const [{ data: previews }, { data: auth }] = await Promise.all([
    supabase.rpc("get_invite_preview", { p_token: token }),
    supabase.auth.getUser(),
  ]);
  const invite = (previews as { sender_display_name: string; sender_username: string; is_valid: boolean }[] | null)?.[0];
  const signedIn = !!auth.user;
  const here = `/invite/${encodeURIComponent(token)}`;

  if (!invite || !invite.is_valid) {
    return (
      <div className="text-center">
        <h1 className="text-[2.2rem]">This invitation has been used or has expired.</h1>
        <p className="mt-4 text-ink-soft">
          Invitation links work once and last 30 days. Ask whoever sent it for a new one.
        </p>
        <div className="mt-10">
          <ButtonLink href={signedIn ? "/" : "/welcome"}>Go to Kos</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center text-center">
      <Avatar name={invite.sender_display_name} size={96} />
      <p className="eyebrow mt-8">You’re invited</p>
      <h1 className="mt-3 text-[2.5rem] leading-[1.05]">
        <span className="voice text-paprika">{invite.sender_display_name}</span> wants you at their table.
      </h1>
      <p className="mt-5 max-w-sm text-ink-soft">
        Join their family circle on Kos to see their recipes, share yours, and cook each other’s food. It’s
        private: only people you both invite can see anything.
      </p>

      {error && (
        <div className="mt-6 w-full text-left">
          <FormMessage>We couldn’t accept this invitation. It may have just been used — ask for a new link.</FormMessage>
        </div>
      )}

      <div className="mt-10 flex w-full flex-col gap-3">
        {signedIn ? (
          <form action={acceptLink.bind(null, token)}>
            <Button type="submit" className="w-full">
              Join {invite.sender_display_name}’s family circle
            </Button>
          </form>
        ) : (
          <>
            <ButtonLink href={`/signup?next=${encodeURIComponent(here)}`}>Create my account</ButtonLink>
            <ButtonLink href={`/login?next=${encodeURIComponent(here)}`} variant="secondary">
              I already have an account
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}

export default function InvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pb-12">
      <header className="flex h-20 items-center">
        <Wordmark />
      </header>
      <main className="flex flex-1 flex-col justify-center py-8">
        <Suspense fallback={<p className="text-center text-ink-soft">Opening your invitation…</p>}>
          <Invitation {...props} />
        </Suspense>
      </main>
      <Ornament className="mx-auto w-32" />
    </div>
  );
}
