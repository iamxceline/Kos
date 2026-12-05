import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CookbookSearch, RecipeList } from "@/components/recipe-list";
import { Avatar, ButtonLink, EmptyState, FormMessage, Ornament } from "@/components/ui";
import { listRecipes } from "@/lib/cookbook";
import { friendlyDate, possessive } from "@/lib/format";
import { createClient, getCurrentProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cookbook" };

export default async function PersonPage({ params, searchParams }: PageProps<"/people/[username]">) {
  const [{ username }, query, viewer] = await Promise.all([params, searchParams, getCurrentProfile()]);
  if (!viewer) notFound();
  const supabase = await createClient();

  // The database only returns profiles the viewer is allowed to see.
  const { data: person } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_path, bio")
    .eq("username", decodeURIComponent(username).toLowerCase())
    .maybeSingle();
  if (!person) notFound();

  const isSelf = person.id === viewer.id;
  const { data: link } = await supabase
    .from("family_members")
    .select("connected_at")
    .eq("member_id", person.id)
    .maybeSingle();
  const isFamily = !!link;

  const q = typeof query.q === "string" ? query.q : "";
  const category = typeof query.category === "string" ? query.category : "";
  const recipes = isFamily || isSelf ? await listRecipes({ authorId: person.id, q, category }) : [];

  const { data: made } =
    isFamily || isSelf
      ? await supabase.from("recreations").select("id").eq("user_id", person.id)
      : { data: [] };

  return (
    <div className="px-5 pt-10">
      {query.welcome && isFamily && (
        <div className="mb-8">
          <FormMessage tone="info">
            Welcome to {possessive(person.display_name)} family circle. You can now see each other’s recipes.
          </FormMessage>
        </div>
      )}

      <header className="flex flex-col items-center text-center">
        <Avatar name={person.display_name} path={person.avatar_path} size={104} />
        <h1 className="voice mt-5 text-[2.4rem]">{person.display_name}</h1>
        <p className="mt-1 text-ink-soft">@{person.username}</p>
        {person.bio && <p className="mt-4 max-w-sm">{person.bio}</p>}
        {(isFamily || isSelf) && (
          <p className="mt-4 text-sm text-ink-soft">
            {recipes.length && !q && !category ? `${recipes.length} ${recipes.length === 1 ? "recipe" : "recipes"} · ` : ""}
            made {made?.length ?? 0} family {made?.length === 1 ? "recipe" : "recipes"}
            {isFamily && link ? ` · family since ${friendlyDate(link.connected_at).toLowerCase()}` : ""}
          </p>
        )}
      </header>

      <Ornament className="mx-auto my-10 max-w-xs" />

      {!isFamily && !isSelf ? (
        <EmptyState
          title="Not in your family circle"
          action={<ButtonLink href="/family">Go to Family</ButtonLink>}
        >
          You can see {possessive(person.display_name)} recipes once you’re in each other’s family circle.
        </EmptyState>
      ) : (
        <section aria-labelledby="their-cookbook">
          <h2 id="their-cookbook" className="voice text-[1.6rem]">
            {isSelf ? "Your cookbook" : `${possessive(person.display_name)} cookbook`}
          </h2>
          <div className="mt-4">
            <CookbookSearch action={`/people/${person.username}`} q={q} category={category} />
          </div>
          <div className="mt-5">
            {recipes.length ? (
              <RecipeList recipes={recipes} showAuthor={false} />
            ) : q || category ? (
              <p className="text-ink-soft">Nothing matches that search.</p>
            ) : (
              <p className="text-ink-soft">
                {isSelf ? "You haven’t shared any recipes yet." : `${person.display_name} hasn’t shared any recipes yet.`}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
