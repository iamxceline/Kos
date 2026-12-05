import Link from "next/link";
import type { RecipeSummary } from "@/lib/cookbook";
import { CATEGORY_LABELS, friendlyDate } from "@/lib/format";
import { PrivateImage } from "./private-image";

/** A quiet list of recipes: thumbnail, title, and who it's from. */
export function RecipeList({ recipes, showAuthor = true }: { recipes: RecipeSummary[]; showAuthor?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {recipes.map((r) => (
        <li key={r.id}>
          <Link href={`/recipes/${r.id}`} className="group flex items-center gap-4 py-3.5">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-soft bg-linen">
              {r.cover ? (
                <PrivateImage
                  path={r.cover.path}
                  alt=""
                  className={`h-full w-full ${r.cover.kind === "meal" ? "object-cover" : "object-cover object-top"}`}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="voice flex h-full w-full items-center justify-center text-[2rem] text-paprika/80"
                >
                  {r.title.charAt(0)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              {r.category && <p className="eyebrow text-[0.68rem]">{CATEGORY_LABELS[r.category]}</p>}
              <p className="font-display text-[1.25rem] leading-tight group-hover:text-paprika">{r.title}</p>
              <p className="mt-1 truncate text-sm text-ink-soft">
                {showAuthor ? `${r.author.display_name} · ` : ""}
                {friendlyDate(r.created_at)}
              </p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Search box + kind-of-dish filter. A plain GET form, so it works without JavaScript. */
export function CookbookSearch({
  action,
  q,
  category,
  hidden,
}: {
  action: string;
  q?: string;
  category?: string;
  hidden?: Record<string, string>;
}) {
  return (
    <form action={action} role="search" className="flex flex-col gap-2 sm:flex-row">
      {Object.entries(hidden ?? {}).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label htmlFor="cookbook-q" className="sr-only">
        Search recipes
      </label>
      <input
        id="cookbook-q"
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Search: chicken, garlic, Christmas…"
        className="min-h-12 flex-1 rounded-full border border-line bg-paper px-5 text-[1rem] placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none"
      />
      <div className="flex gap-2">
        <label htmlFor="cookbook-cat" className="sr-only">
          Kind of dish
        </label>
        <select
          id="cookbook-cat"
          name="category"
          defaultValue={category ?? ""}
          className="min-h-12 flex-1 rounded-full border border-line bg-paper px-4 text-[0.95rem] sm:flex-none"
        >
          <option value="">All dishes</option>
          {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="min-h-12 shrink-0 rounded-full bg-ink px-5 text-[0.95rem] font-semibold text-paper hover:bg-ink/85"
        >
          Search
        </button>
      </div>
    </form>
  );
}
