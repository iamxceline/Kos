"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type NewRecipe = {
  title: string;
  story?: string;
  body?: string;
  ingredients?: string;
  instructions?: string;
  prep_minutes?: number | null;
  cook_minutes?: number | null;
  servings?: string;
  notes?: string;
  category?: string;
  media: { path: string; kind: "handwritten" | "meal" }[];
};

/** A blank or zero time means "not given". */
const minutes = (n: unknown) => {
  if (n == null || n === "") return null;
  const v = typeof n === "number" ? n : Number(n);
  return Number.isFinite(v) && v > 0 && v <= 10000 ? Math.round(v) : null;
};

/** Publishes a recipe. The database re-checks everything, including photo ownership. */
export async function publishRecipe(recipe: NewRecipe): Promise<{ id?: string; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("publish_recipe", {
    p_title: recipe.title,
    p_story: recipe.story ?? null,
    p_body: recipe.body ?? null,
    p_ingredients: recipe.ingredients ?? null,
    p_instructions: recipe.instructions ?? null,
    p_prep_minutes: minutes(recipe.prep_minutes),
    p_cook_minutes: minutes(recipe.cook_minutes),
    p_servings: recipe.servings ?? null,
    p_notes: recipe.notes ?? null,
    p_category: recipe.category || null,
    p_media: recipe.media,
  });
  if (error) {
    const human = /^(Please|Image not found)/.test(error.message);
    return { error: human ? error.message : "We couldn’t publish your recipe. Please try again." };
  }
  revalidatePath("/", "layout");
  return { id: data as string };
}
