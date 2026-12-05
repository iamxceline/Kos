import type { Metadata } from "next";
import Link from "next/link";
import { PotIcon } from "@/components/icons";
import { Avatar, Button, ButtonLink, FormMessage, Ornament } from "@/components/ui";
import { friendlyDate, possessive } from "@/lib/format";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";
import { signOut } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage({ searchParams }: PageProps<"/profile">) {
  const [query, profile] = await Promise.all([searchParams, getCurrentProfile()]);
  if (!profile) return null;
  const supabase = await createClient();

  const [{ count: recipeCount }, { data: made }] = await Promise.all([
    supabase.from("recipes").select("id", { count: "exact", head: true }).eq("author_id", profile.id),
    supabase
      .from("recreations")
      .select(
        `id, created_at, caption,
         recipe:recipes(id, title, author:profiles!recipes_author_id_fkey(display_name))`,
      )
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  type Made = { id: string; created_at: string; caption: string | null; recipe: { id: string; title: string; author: { display_name: string } } | null };
  const activity = ((made ?? []) as unknown as Made[]).filter((m) => m.recipe);

  return (
    <div className="px-5 pt-10">
      {query.saved && (
        <div className="mb-8">
          <FormMessage tone="info">Your profile is updated.</FormMessage>
        </div>
      )}
      <div className="flex flex-col items-center text-center">
        <Avatar name={profile.display_name} path={profile.avatar_path} size={104} />
        <h1 className="voice mt-5 text-[2.4rem]">{profile.display_name}</h1>
        <p className="mt-1 text-ink-soft">@{profile.username}</p>
        {profile.bio && <p className="mt-4 max-w-sm">{profile.bio}</p>}
        <div className="mt-6 flex gap-3">
          <ButtonLink href="/profile/edit" variant="secondary">
            Edit profile
          </ButtonLink>
          <ButtonLink href="/cookbook" variant="secondary">
            My cookbook{recipeCount ? ` (${recipeCount})` : ""}
          </ButtonLink>
        </div>
      </div>

      <Ornament className="mx-auto my-10 max-w-xs" />

      <section aria-labelledby="activity">
        <h2 id="activity" className="voice text-[1.6rem]">
          What you’ve cooked
        </h2>
        {activity.length === 0 ? (
          <p className="mt-2 text-ink-soft">
            When you cook a family recipe, tap <strong>I made this</strong> on it. Your cooking diary builds up here.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {activity.map((m) => (
              <li key={m.id}>
                <Link href={`/recipes/${m.recipe!.id}`} className="group flex items-start gap-3 py-3.5">
                  <span className="mt-0.5 text-olive">
                    <PotIcon size={22} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold group-hover:text-paprika">
                      {possessive(m.recipe!.author.display_name)} {m.recipe!.title}
                    </span>
                    {m.caption && <span className="voice block truncate text-ink-soft">“{m.caption}”</span>}
                    <span className="block text-sm text-ink-soft">{friendlyDate(m.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="account" className="mx-auto mt-14 max-w-sm">
        <h2 id="account" className="eyebrow">
          Account
        </h2>
        <Link
          href="/notifications/settings"
          className="mt-3 flex min-h-12 items-center justify-between border-y border-line py-2 font-semibold hover:text-paprika"
        >
          Notification settings <span aria-hidden="true">→</span>
        </Link>
        <form action={signOut} className="mt-6">
          <Button type="submit" variant="secondary" className="w-full">
            Log out
          </Button>
        </form>
      </section>
    </div>
  );
}
