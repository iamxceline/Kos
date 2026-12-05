import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Person = { id: string; username: string; display_name: string; avatar_path: string | null };
export type Media = { kind: "handwritten" | "meal"; storage_path: string };

export type FeedRecipe = {
  kind: "recipe";
  id: string;
  created_at: string;
  title: string;
  story: string | null;
  excerpt: string | null;
  category: string | null;
  author: Person;
  media: Media[];
  likes: number;
  comments: number;
  recreations: number;
  likedByMe: boolean;
  savedByMe: boolean;
};

export type FeedRecreation = {
  kind: "recreation";
  id: string;
  created_at: string;
  caption: string | null;
  modifications: string | null;
  cook: Person;
  photos: string[];
  recipe: { id: string; title: string; author: Person };
};

export type FeedItem = FeedRecipe | FeedRecreation;

const PERSON = "id, username, display_name, avatar_path";

/**
 * The home feed, newest first. Every query runs as the signed-in person, so the
 * database decides what's included; nothing here widens access.
 */
export async function getFeed(viewerId: string, limit = 30): Promise<FeedItem[]> {
  const supabase = await createClient();

  const { data: items } = await supabase
    .from("feed_items")
    .select("kind, item_id, recipe_id, actor_id, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (!items?.length) return [];

  const recipeIds = [...new Set(items.map((i) => i.recipe_id))];
  const recreationIds = items.filter((i) => i.kind === "recreation").map((i) => i.item_id);

  const [recipesRes, recreationsRes, likesRes, commentsRes, recreationCountRes, savedRes] = await Promise.all([
    supabase
      .from("recipes")
      .select(
        `id, title, story, body, ingredients, category, created_at,
         author:profiles!recipes_author_id_fkey(${PERSON}),
         media:recipe_media(kind, storage_path, position)`,
      )
      .in("id", recipeIds),
    recreationIds.length
      ? supabase
          .from("recreations")
          .select(
            `id, recipe_id, caption, modifications, created_at,
             cook:profiles!recreations_user_id_fkey(${PERSON}),
             photos:recreation_media(storage_path, position)`,
          )
          .in("id", recreationIds)
      : Promise.resolve({ data: [] as never[] }),
    supabase.from("likes").select("recipe_id, user_id").in("recipe_id", recipeIds),
    supabase.from("comments").select("recipe_id").in("recipe_id", recipeIds),
    supabase.from("recreations").select("recipe_id").in("recipe_id", recipeIds),
    // People can only ever read their own saves.
    supabase.from("saved_recipes").select("recipe_id").in("recipe_id", recipeIds),
  ]);
  const likedByMe = new Set(likesRes.data?.filter((l) => l.user_id === viewerId).map((l) => l.recipe_id));
  const savedByMe = new Set(savedRes.data?.map((s) => s.recipe_id));

  const tally = (rows: { recipe_id: string }[] | null) => {
    const m = new Map<string, number>();
    rows?.forEach((r) => m.set(r.recipe_id, (m.get(r.recipe_id) ?? 0) + 1));
    return m;
  };
  const likeCounts = tally(likesRes.data);
  const commentCounts = tally(commentsRes.data);
  const recreationCounts = tally(recreationCountRes.data);

  type RecipeRow = {
    id: string;
    title: string;
    story: string | null;
    body: string | null;
    ingredients: string | null;
    category: string | null;
    created_at: string;
    author: Person;
    media: (Media & { position: number })[];
  };
  const recipes = new Map<string, RecipeRow>(
    ((recipesRes.data ?? []) as unknown as RecipeRow[]).map((r) => [r.id, r]),
  );

  type RecreationRow = {
    id: string;
    recipe_id: string;
    caption: string | null;
    modifications: string | null;
    created_at: string;
    cook: Person;
    photos: { storage_path: string; position: number }[];
  };
  const recreations = new Map<string, RecreationRow>(
    ((recreationsRes.data ?? []) as unknown as RecreationRow[]).map((r) => [r.id, r]),
  );

  const feed: FeedItem[] = [];
  for (const item of items) {
    const recipe = recipes.get(item.recipe_id);
    if (!recipe) continue;
    if (item.kind === "recipe") {
      feed.push({
        kind: "recipe",
        id: recipe.id,
        created_at: recipe.created_at,
        title: recipe.title,
        story: recipe.story,
        excerpt: recipe.ingredients ?? recipe.body,
        category: recipe.category,
        author: recipe.author,
        media: [...recipe.media].sort((a, b) => a.position - b.position),
        likes: likeCounts.get(recipe.id) ?? 0,
        comments: commentCounts.get(recipe.id) ?? 0,
        recreations: recreationCounts.get(recipe.id) ?? 0,
        likedByMe: likedByMe.has(recipe.id),
        savedByMe: savedByMe.has(recipe.id),
      });
    } else {
      const rc = recreations.get(item.item_id);
      if (!rc) continue;
      feed.push({
        kind: "recreation",
        id: rc.id,
        created_at: rc.created_at,
        caption: rc.caption,
        modifications: rc.modifications,
        cook: rc.cook,
        photos: [...rc.photos].sort((a, b) => a.position - b.position).map((p) => p.storage_path),
        recipe: { id: recipe.id, title: recipe.title, author: recipe.author },
      });
    }
  }
  return feed;
}
