import "server-only";
import type { Person } from "@/lib/feed";
import { CATEGORY_LABELS } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type RecipeSummary = {
  id: string;
  title: string;
  category: string | null;
  created_at: string;
  author: Person;
  cover: { path: string; kind: "handwritten" | "meal" } | null;
};

export type CookbookFilter = {
  /** Only recipes by this person. */
  authorId?: string;
  /** All visible recipes except this person's (i.e. "my family's"). */
  excludeAuthorId?: string;
  /** Only recipes this person has saved. */
  savedBy?: string;
  q?: string;
  category?: string;
};

const PERSON = "id, username, display_name, avatar_path";

/** Strip characters that have meaning in PostgREST filter syntax. */
function cleanQuery(q: string) {
  return q.replace(/[,()%*\\:."']/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export async function listRecipes(filter: CookbookFilter): Promise<RecipeSummary[]> {
  const supabase = await createClient();

  let savedIds: string[] | undefined;
  if (filter.savedBy) {
    const { data } = await supabase
      .from("saved_recipes")
      .select("recipe_id")
      .eq("user_id", filter.savedBy)
      .order("created_at", { ascending: false });
    savedIds = (data ?? []).map((r) => r.recipe_id);
    if (!savedIds.length) return [];
  }

  let query = supabase
    .from("recipes")
    .select(
      `id, title, category, created_at,
       author:profiles!recipes_author_id_fkey(${PERSON}),
       media:recipe_media(kind, storage_path, position)`,
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (filter.authorId) query = query.eq("author_id", filter.authorId);
  if (filter.excludeAuthorId) query = query.neq("author_id", filter.excludeAuthorId);
  if (savedIds) query = query.in("id", savedIds);
  if (filter.category && filter.category in CATEGORY_LABELS) query = query.eq("category", filter.category);
  // Every word must appear somewhere in the recipe (title, ingredients, story…).
  const words = (filter.q ? cleanQuery(filter.q) : "").split(" ").filter((w) => w.length >= 2).slice(0, 5);
  for (const word of words) {
    query = query.or(
      ["title", "ingredients", "body", "instructions", "story", "notes"].map((c) => `${c}.ilike.%${word}%`).join(","),
    );
  }

  const { data } = await query;
  type Row = Omit<RecipeSummary, "cover"> & {
    media: { kind: "handwritten" | "meal"; storage_path: string; position: number }[];
  };
  return ((data ?? []) as unknown as Row[]).map(({ media, ...r }) => {
    const sorted = [...media].sort((a, b) => a.position - b.position);
    const pick = sorted.find((m) => m.kind === "meal") ?? sorted[0];
    return { ...r, cover: pick ? { path: pick.storage_path, kind: pick.kind } : null };
  });
}
