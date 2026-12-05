import "server-only";
import type { Media, Person } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

const PERSON = "id, username, display_name, avatar_path";

export type RecipeComment = {
  id: string;
  body: string;
  created_at: string;
  parent_id: string | null;
  author: Person;
  replies: RecipeComment[];
};

export type Recreation = {
  id: string;
  caption: string | null;
  modifications: string | null;
  created_at: string;
  cook: Person;
  photos: string[];
};

export type RecipeDetail = {
  id: string;
  title: string;
  story: string | null;
  body: string | null;
  ingredients: string | null;
  instructions: string | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  servings: string | null;
  notes: string | null;
  category: string | null;
  created_at: string;
  updated_at: string;
  author: Person;
  cards: string[];
  meals: string[];
  comments: RecipeComment[];
  commentCount: number;
  recreations: Recreation[];
  likedBy: Person[];
  likedByMe: boolean;
  savedByMe: boolean;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Everything on a recipe page. Returns null when the recipe doesn't exist OR
 * the reader isn't allowed to see it — deliberately indistinguishable.
 */
export async function getRecipe(id: string, viewerId: string): Promise<RecipeDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();

  const { data: recipe } = await supabase
    .from("recipes")
    .select(
      `id, title, story, body, ingredients, instructions, prep_minutes, cook_minutes, servings, notes,
       category, created_at, updated_at,
       author:profiles!recipes_author_id_fkey(${PERSON}),
       media:recipe_media(kind, storage_path, position)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!recipe) return null;

  const [comments, recreations, likes, saved] = await Promise.all([
    supabase
      .from("comments")
      .select(`id, body, created_at, parent_id, author:profiles!comments_author_id_fkey(${PERSON})`)
      .eq("recipe_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("recreations")
      .select(
        `id, caption, modifications, created_at,
         cook:profiles!recreations_user_id_fkey(${PERSON}),
         photos:recreation_media(storage_path, position)`,
      )
      .eq("recipe_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("likes")
      .select(`user_id, created_at, person:profiles!likes_user_id_fkey(${PERSON})`)
      .eq("recipe_id", id)
      .order("created_at", { ascending: true }),
    supabase.from("saved_recipes").select("recipe_id").eq("recipe_id", id).eq("user_id", viewerId),
  ]);

  const media = ((recipe.media ?? []) as (Media & { position: number })[]).sort((a, b) => a.position - b.position);

  type CommentRow = Omit<RecipeComment, "replies">;
  const rows = (comments.data ?? []) as unknown as CommentRow[];
  const top: RecipeComment[] = rows.filter((c) => !c.parent_id).map((c) => ({ ...c, replies: [] }));
  const byId = new Map(top.map((c) => [c.id, c]));
  rows.filter((c) => c.parent_id).forEach((c) => byId.get(c.parent_id!)?.replies.push({ ...c, replies: [] }));

  type RecreationRow = Omit<Recreation, "photos"> & { photos: { storage_path: string; position: number }[] };
  type LikeRow = { user_id: string; person: Person | null };
  const likeRows = (likes.data ?? []) as unknown as LikeRow[];

  return {
    ...(recipe as unknown as Omit<RecipeDetail, "cards" | "meals" | "comments" | "commentCount" | "recreations" | "likedBy" | "likedByMe" | "savedByMe">),
    cards: media.filter((m) => m.kind === "handwritten").map((m) => m.storage_path),
    meals: media.filter((m) => m.kind === "meal").map((m) => m.storage_path),
    comments: top,
    commentCount: rows.length,
    recreations: ((recreations.data ?? []) as unknown as RecreationRow[]).map((r) => ({
      ...r,
      photos: [...r.photos].sort((a, b) => a.position - b.position).map((p) => p.storage_path),
    })),
    likedBy: likeRows.map((l) => l.person).filter((p): p is Person => !!p),
    likedByMe: likeRows.some((l) => l.user_id === viewerId),
    savedByMe: (saved.data ?? []).length > 0,
  };
}
