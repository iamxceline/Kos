import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, PotIcon } from "@/components/icons";
import { PrivateImage } from "@/components/private-image";
import { Avatar, ButtonLink, FormMessage, Ornament, mediaUrl } from "@/components/ui";
import { CATEGORY_LABELS, friendlyDate, possessive } from "@/lib/format";
import { getRecipe } from "@/lib/recipe";
import { getCurrentProfile } from "@/lib/supabase/server";
import { LikeButton, SaveButton, ShareButton } from "@/components/recipe-actions";
import { Comments } from "./comments";
import { DeleteRecipe } from "./delete-recipe";

export const metadata: Metadata = { title: "Recipe" };

function lines(text: string) {
  return text
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

function paragraphs(text: string) {
  const byBlank = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return byBlank.length > 1 ? byBlank : lines(text);
}

function timing(mins: number | null) {
  if (!mins) return null;
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} hr ${m} min` : `${h} hr${h > 1 ? "s" : ""}`;
}

export default async function RecipePage({ params, searchParams }: PageProps<"/recipes/[id]">) {
  const [{ id }, query, viewer] = await Promise.all([params, searchParams, getCurrentProfile()]);
  if (!viewer) notFound();
  const recipe = await getRecipe(id, viewer.id);
  if (!recipe) notFound();

  const isAuthor = recipe.author.id === viewer.id;
  // Small automatic changes happen right after publishing; only count real edits.
  const edited = new Date(recipe.updated_at).getTime() - new Date(recipe.created_at).getTime() > 60_000;
  const [hero, ...moreMeals] = recipe.meals;
  const times = [
    ["Prep", timing(recipe.prep_minutes)],
    ["Cook", timing(recipe.cook_minutes)],
    ["Serves", recipe.servings],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <article className="pb-10">
      <div className="px-5 pt-4">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-[0.95rem] text-ink-soft hover:text-ink">
          <ArrowLeftIcon size={20} /> Home
        </Link>
      </div>

      {(query.new || query.edited) && (
        <div className="px-5 pb-4">
          <FormMessage tone="info">
            {query.new ? "Published! Your family can see it now." : "Saved. Your family will see the updated recipe."}
          </FormMessage>
        </div>
      )}

      {hero && (
        <PrivateImage path={hero} alt={`${recipe.title}`} eager className="aspect-[4/5] w-full object-cover sm:rounded-soft" />
      )}
      {moreMeals.length > 0 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto px-5 sm:px-0" aria-label="More photos">
          {moreMeals.map((p, i) => (
            <li key={p} className="shrink-0">
              <a href={mediaUrl("recipe-media", p)} target="_blank" rel="noreferrer">
                <PrivateImage path={p} alt={`${recipe.title}, photo ${i + 2}`} className="h-28 w-28 rounded-soft object-cover" />
              </a>
            </li>
          ))}
        </ul>
      )}

      <header className="px-5 pt-7">
        {recipe.category && <p className="eyebrow">{CATEGORY_LABELS[recipe.category]}</p>}
        <h1 className="mt-2 text-[2.6rem] leading-[1.04]">{recipe.title}</h1>
        <div className="mt-5 flex items-center gap-3">
          <Link href={`/people/${recipe.author.username}`}>
            <Avatar name={recipe.author.display_name} path={recipe.author.avatar_path} size={44} />
          </Link>
          <p className="leading-tight">
            <span className="text-ink-soft">From </span>
            <Link href={`/people/${recipe.author.username}`} className="font-semibold hover:text-paprika">
              {possessive(recipe.author.display_name)} cookbook
            </Link>
            <span className="block text-sm text-ink-soft">
              <time dateTime={recipe.created_at}>{friendlyDate(recipe.created_at)}</time>
              {edited && <> · updated {friendlyDate(recipe.updated_at)}</>}
            </span>
          </p>
        </div>
        {times.length > 0 && (
          <dl className="mt-6 flex divide-x divide-line border-y border-line py-3">
            {times.map(([k, v]) => (
              <div key={k} className="flex-1 px-3 text-center first:pl-0 last:pr-0">
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-1 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      {recipe.story && (
        <p className="voice mx-5 mt-7 text-[1.3rem] leading-snug text-ink">
          &ldquo;{recipe.story}&rdquo;
        </p>
      )}

      <section aria-labelledby="the-recipe" className="mt-10 px-5">
        <h2 id="the-recipe" className="sr-only">
          The recipe
        </h2>

        {recipe.cards.length > 0 && (
          <div className="-mx-5 bg-linen px-8 py-10 sm:mx-0 sm:rounded-soft">
            <ul className="mx-auto flex max-w-md flex-col gap-10">
              {recipe.cards.map((p, i) => (
                <li key={p}>
                  <a
                    href={mediaUrl("recipe-media", p)}
                    target="_blank"
                    rel="noreferrer"
                    className={`recipe-card-frame block ${i % 2 ? "rotate-[1.4deg]" : ""}`}
                  >
                    <PrivateImage
                      path={p}
                      alt={`${possessive(recipe.author.display_name)} handwritten recipe${recipe.cards.length > 1 ? `, page ${i + 1}` : ""}`}
                      className="w-full"
                    />
                  </a>
                  <p className="mt-4 text-center text-sm text-ink-soft">Tap to see it full size</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {recipe.ingredients && (
          <div className="mt-10">
            <h3 className="voice text-[1.5rem]">Ingredients</h3>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {lines(recipe.ingredients).map((l, i) => (
                <li key={i} className="py-2.5">
                  {l}
                </li>
              ))}
            </ul>
          </div>
        )}

        {recipe.instructions && (
          <div className="mt-10">
            <h3 className="voice text-[1.5rem]">Method</h3>
            <ol className="mt-4 space-y-5">
              {paragraphs(recipe.instructions).map((p, i) => (
                <li key={i} className="flex gap-4">
                  <span aria-hidden="true" className="font-display text-[1.4rem] leading-none text-paprika">
                    {i + 1}
                  </span>
                  <p className="flex-1">{p}</p>
                </li>
              ))}
            </ol>
          </div>
        )}

        {recipe.body && (
          <div className="mt-10">
            {(recipe.cards.length > 0 || recipe.ingredients) && <h3 className="voice text-[1.5rem]">In {possessive(recipe.author.display_name)} words</h3>}
            <div className="mt-4 space-y-4 text-[1.08rem] leading-relaxed">
              {recipe.body.split(/\n\s*\n/).map((p, i) => (
                <p key={i} className="whitespace-pre-line">
                  {p}
                </p>
              ))}
            </div>
          </div>
        )}

        {recipe.notes && (
          <aside className="mt-10 border-l-[3px] border-saffron bg-paper px-5 py-4">
            <p className="eyebrow">Notes from {recipe.author.display_name}</p>
            <p className="mt-2 whitespace-pre-line">{recipe.notes}</p>
          </aside>
        )}
      </section>

      <div className="mt-10 px-5">
        <ButtonLink href={`/recipes/${recipe.id}/made-it`} variant="secondary" className="w-full">
          <PotIcon size={22} /> I made this
        </ButtonLink>
        <div className="mt-3 flex items-center justify-center gap-1">
          <LikeButton recipeId={recipe.id} liked={recipe.likedByMe} count={recipe.likedBy.length} showLabel />
          <SaveButton recipeId={recipe.id} saved={recipe.savedByMe} showLabel />
          <ShareButton recipeId={recipe.id} title={recipe.title} showLabel />
        </div>
        {recipe.likedBy.length > 0 && (
          <p className="mt-2 text-center text-sm text-ink-soft">
            Liked by {recipe.likedBy.map((p) => (p.id === viewer.id ? "you" : p.display_name)).join(", ")}
          </p>
        )}
      </div>

      <Ornament className="mx-5 my-12" />

      <section id="made" aria-labelledby="made-heading" className="scroll-mt-20 px-5">
        <h2 id="made-heading" className="voice text-[1.6rem]">
          Made by the family
        </h2>
        {recipe.recreations.length === 0 ? (
          <p className="mt-2 text-ink-soft">
            No one has made this yet. {isAuthor ? "When family cook it, their photos and tweaks will gather here." : "Be the first!"}
          </p>
        ) : (
          <ul className="mt-5 space-y-6">
            {recipe.recreations.map((r) => (
              <li key={r.id} className="overflow-hidden rounded-soft border border-line bg-paper">
                {r.photos[0] && (
                  <PrivateImage path={r.photos[0]} alt={`${possessive(r.cook.display_name)} ${recipe.title}`} className="aspect-[4/3] w-full object-cover" />
                )}
                <div className="p-4">
                  <p className="flex items-center gap-2">
                    <Avatar name={r.cook.display_name} path={r.cook.avatar_path} size={32} />
                    <span>
                      <Link href={`/people/${r.cook.username}`} className="font-semibold hover:text-paprika">
                        {r.cook.display_name}
                      </Link>
                      <span className="text-sm text-ink-soft"> · {friendlyDate(r.created_at)}</span>
                    </span>
                  </p>
                  {r.caption && <p className="voice mt-3 text-[1.1rem] leading-snug">&ldquo;{r.caption}&rdquo;</p>}
                  {r.modifications && (
                    <p className="mt-2 text-[0.95rem] text-ink-soft">
                      <span className="font-semibold text-ink">What I changed: </span>
                      {r.modifications}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="comments" aria-labelledby="talk" className="mt-14 scroll-mt-20 px-5">
        <h2 id="talk" className="voice text-[1.6rem]">
          Questions &amp; conversation
        </h2>
        <Comments
          recipeId={recipe.id}
          comments={recipe.comments}
          viewerId={viewer.id}
          viewerName={viewer.display_name}
          viewerAvatar={viewer.avatar_path}
          isAuthor={isAuthor}
        />
      </section>

      {isAuthor && (
        <div className="mt-14 flex flex-wrap items-start justify-between gap-4 border-t border-line px-5 pt-6">
          <ButtonLink href={`/recipes/${recipe.id}/edit`} variant="secondary">
            Edit recipe
          </ButtonLink>
          <DeleteRecipe id={recipe.id} title={recipe.title} />
        </div>
      )}
    </article>
  );
}
