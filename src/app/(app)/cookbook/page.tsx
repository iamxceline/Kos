import type { Metadata } from "next";
import Link from "next/link";
import { CookbookSearch, RecipeList } from "@/components/recipe-list";
import { ButtonLink, EmptyState } from "@/components/ui";
import { listRecipes } from "@/lib/cookbook";
import { getCurrentProfile } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cookbook" };

const TABS = [
  { key: "mine", label: "My recipes" },
  { key: "family", label: "Family’s" },
  { key: "saved", label: "Saved" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default async function CookbookPage({ searchParams }: PageProps<"/cookbook">) {
  const [params, profile] = await Promise.all([searchParams, getCurrentProfile()]);
  if (!profile) return null;

  const tab: Tab = TABS.some((t) => t.key === params.tab) ? (params.tab as Tab) : "mine";
  const q = typeof params.q === "string" ? params.q : "";
  const category = typeof params.category === "string" ? params.category : "";

  const recipes = await listRecipes({
    q,
    category,
    ...(tab === "mine" && { authorId: profile.id }),
    ...(tab === "family" && { excludeAuthorId: profile.id }),
    ...(tab === "saved" && { savedBy: profile.id }),
  });
  const searching = !!(q || category);

  return (
    <div className="px-5 pt-8">
      <p className="eyebrow">Cookbook</p>
      <h1 className="mt-2 text-[2.2rem]">
        {tab === "mine" ? "Your cookbook" : tab === "family" ? "Your family’s cookbooks" : "Saved recipes"}
      </h1>

      <nav aria-label="Cookbook sections" className="mt-6">
        <ul className="flex gap-1 rounded-full bg-linen p-1">
          {TABS.map((t) => (
            <li key={t.key} className="flex-1">
              <Link
                href={`/cookbook?tab=${t.key}`}
                aria-current={t.key === tab ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center rounded-full text-[0.95rem] font-semibold ${
                  t.key === tab ? "bg-paper text-ink shadow-sm" : "text-ink-soft hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-5">
        <CookbookSearch action="/cookbook" q={q} category={category} hidden={{ tab }} />
      </div>

      <div className="mt-6">
        {recipes.length > 0 ? (
          <>
            <p className="mb-3 text-sm text-ink-soft" aria-live="polite">
              {recipes.length} {recipes.length === 1 ? "recipe" : "recipes"}
              {searching && (
                <>
                  {" "}·{" "}
                  <Link href={`/cookbook?tab=${tab}`} className="text-paprika underline underline-offset-4">
                    Clear search
                  </Link>
                </>
              )}
            </p>
            <RecipeList recipes={recipes} showAuthor={tab !== "mine"} />
          </>
        ) : searching ? (
          <EmptyState title="Nothing matches that" action={<ButtonLink href={`/cookbook?tab=${tab}`} variant="secondary">Clear search</ButtonLink>}>
            Try another word, or a different kind of dish.
          </EmptyState>
        ) : tab === "mine" ? (
          <EmptyState title="Your first page is blank" action={<ButtonLink href="/create">Share a recipe</ButtonLink>}>
            Every recipe you share gathers here. Start with the one everyone always asks you for.
          </EmptyState>
        ) : tab === "family" ? (
          <EmptyState title="No family recipes yet" action={<ButtonLink href="/family">Invite family</ButtonLink>}>
            Recipes from everyone in your family circle will appear here.
          </EmptyState>
        ) : (
          <EmptyState title="Nothing saved yet">
            Save a family recipe to keep it close. It stays theirs — you’re just keeping a bookmark.
          </EmptyState>
        )}
      </div>
    </div>
  );
}
