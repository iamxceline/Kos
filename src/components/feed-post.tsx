import Link from "next/link";
import type { FeedRecipe, FeedRecreation, Person } from "@/lib/feed";
import { CATEGORY_LABELS, friendlyDate, possessive } from "@/lib/format";
import { BookmarkIcon, CommentIcon, HeartIcon, PotIcon, ShareIcon } from "./icons";
import { Avatar, mediaUrl } from "./ui";

function Byline({ person, date, children }: { person: Person; date: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-5">
      <Avatar name={person.display_name} path={person.avatar_path} size={42} />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate">
          <span className="font-semibold text-ink">{person.display_name}</span>
          {children}
        </p>
        <p className="mt-0.5 text-sm text-ink-soft">
          <time dateTime={date}>{friendlyDate(date)}</time>
        </p>
      </div>
    </div>
  );
}

function PrivateImage({ path, alt, className = "" }: { path: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private, permission-checked images
    <img src={mediaUrl("recipe-media", path)} alt={alt} loading="lazy" className={className} />
  );
}

function ActionBar({ recipe }: { recipe: FeedRecipe }) {
  const action =
    "inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-[0.95rem] text-ink hover:bg-linen";
  return (
    <div className="flex items-center justify-between gap-2 px-3">
      <div className="flex items-center">
        <button type="button" className={action}>
          <HeartIcon size={22} />
          <span className="sr-only sm:not-sr-only">Like</span>
          {recipe.likes > 0 && <span className="text-ink-soft">{recipe.likes}</span>}
        </button>
        <Link href={`/recipes/${recipe.id}#comments`} className={action}>
          <CommentIcon size={22} />
          <span className="sr-only sm:not-sr-only">Comment</span>
          {recipe.comments > 0 && <span className="text-ink-soft">{recipe.comments}</span>}
        </Link>
        <button type="button" className={action}>
          <BookmarkIcon size={22} />
          <span className="sr-only sm:not-sr-only">Save</span>
        </button>
        <button type="button" className={action}>
          <ShareIcon size={22} />
          <span className="sr-only sm:not-sr-only">Share</span>
        </button>
      </div>
      <Link
        href={`/recipes/${recipe.id}/made-it`}
        className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ink/20 px-4 text-[0.95rem] font-semibold text-ink hover:border-ink/50"
      >
        <PotIcon size={20} />I made this
      </Link>
    </div>
  );
}

export function RecipePost({ recipe }: { recipe: FeedRecipe }) {
  const meal = recipe.media.find((m) => m.kind === "meal");
  const card = recipe.media.find((m) => m.kind === "handwritten");
  const href = `/recipes/${recipe.id}`;

  return (
    <article className="py-7" aria-labelledby={`r-${recipe.id}`}>
      <Byline person={recipe.author} date={recipe.created_at}>
        <span className="text-ink-soft"> shared a recipe</span>
      </Byline>

      {(meal || card) && (
      <Link href={href} className="group mt-4 block" tabIndex={-1} aria-hidden="true">
        {meal ? (
          <div className="relative">
            <PrivateImage path={meal.storage_path} alt="" className="aspect-[4/5] w-full object-cover sm:rounded-soft" />
            {card && (
              <div className="recipe-card-frame absolute right-4 bottom-4 w-[34%] rotate-[3deg]">
                <PrivateImage path={card.storage_path} alt="" className="w-full" />
              </div>
            )}
          </div>
        ) : card ? (
          <div className="bg-linen px-10 py-10 sm:rounded-soft">
            <div className="recipe-card-frame mx-auto max-w-sm">
              <PrivateImage path={card.storage_path} alt="" className="w-full" />
            </div>
          </div>
        ) : null}
      </Link>
      )}

      <div className={`${meal || card ? "mt-5" : "mt-4"} px-5`}>
        {recipe.category && <p className="eyebrow mb-1.5">{CATEGORY_LABELS[recipe.category]}</p>}
        <h2 id={`r-${recipe.id}`} className="text-[1.75rem]">
          <Link href={href} className="hover:text-paprika">
            {recipe.title}
          </Link>
        </h2>
        {recipe.story && <p className="mt-2 line-clamp-3 text-ink-soft">{recipe.story}</p>}
        {!meal && !card && recipe.excerpt && (
          <Link
            href={href}
            className="mt-4 block border-l-[3px] border-saffron bg-paper px-5 py-4 hover:bg-linen/60"
          >
            <span className="eyebrow block">The recipe</span>
            <span className="mt-2 line-clamp-5 whitespace-pre-line text-ink">{recipe.excerpt}</span>
          </Link>
        )}
        {recipe.recreations > 0 && (
          <p className="voice mt-3 text-[0.98rem] text-olive">
            Made by {recipe.recreations} {recipe.recreations === 1 ? "person" : "people"} in the family
          </p>
        )}
      </div>

      <div className="mt-3">
        <ActionBar recipe={recipe} />
      </div>
    </article>
  );
}

export function RecreationPost({ item }: { item: FeedRecreation }) {
  const photo = item.photos[0];
  return (
    <article className="py-7" aria-label={`${item.cook.display_name} made ${item.recipe.title}`}>
      <Byline person={item.cook} date={item.created_at}>
        <span className="text-ink-soft"> made </span>
        <span className="font-semibold text-ink">{possessive(item.recipe.author.display_name)}</span>
        <span className="text-ink-soft"> recipe</span>
      </Byline>

      <div className="mx-5 mt-4 overflow-hidden rounded-soft border border-line bg-paper">
        {photo && <PrivateImage path={photo} alt={`${item.cook.display_name}’s ${item.recipe.title}`} className="aspect-[4/3] w-full object-cover" />}
        <div className="p-5">
          <p className="eyebrow flex items-center gap-1.5 text-olive">
            <PotIcon size={16} /> I made this
          </p>
          <h2 className="mt-2 text-[1.35rem]">
            <Link href={`/recipes/${item.recipe.id}`} className="hover:text-paprika">
              {item.recipe.title}
            </Link>
          </h2>
          {item.caption && <p className="voice mt-3 text-[1.1rem] leading-snug text-ink">&ldquo;{item.caption}&rdquo;</p>}
          {item.modifications && (
            <p className="mt-3 text-[0.95rem] text-ink-soft">
              <span className="font-semibold text-ink">What I changed: </span>
              {item.modifications}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
