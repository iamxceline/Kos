"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Every action runs as the signed-in person; the database decides whether it's
// allowed (only family can like, save or comment on a recipe).

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return { supabase, userId: data.user?.id };
}

export async function setLiked(recipeId: string, liked: boolean): Promise<{ error?: string }> {
  const { supabase, userId } = await me();
  if (!userId) return { error: "Please log in again." };
  const { error } = liked
    ? await supabase.from("likes").upsert({ recipe_id: recipeId, user_id: userId }, { ignoreDuplicates: true })
    : await supabase.from("likes").delete().eq("recipe_id", recipeId).eq("user_id", userId);
  if (error) return { error: "That didn’t work. Please try again." };
  revalidatePath("/", "layout");
  return {};
}

export async function setSaved(recipeId: string, saved: boolean): Promise<{ error?: string }> {
  const { supabase, userId } = await me();
  if (!userId) return { error: "Please log in again." };
  const { error } = saved
    ? await supabase.from("saved_recipes").upsert({ recipe_id: recipeId, user_id: userId }, { ignoreDuplicates: true })
    : await supabase.from("saved_recipes").delete().eq("recipe_id", recipeId).eq("user_id", userId);
  if (error) return { error: "That didn’t work. Please try again." };
  revalidatePath("/", "layout");
  return {};
}

export async function addComment(
  recipeId: string,
  body: string,
  parentId?: string,
): Promise<{ id?: string; error?: string }> {
  const text = body.trim();
  if (!text) return { error: "Write something first." };
  if (text.length > 4000) return { error: "That’s a little long. Please keep it under 4,000 characters." };
  const { supabase, userId } = await me();
  if (!userId) return { error: "Please log in again." };
  const { data, error } = await supabase
    .from("comments")
    .insert({ recipe_id: recipeId, author_id: userId, body: text, parent_id: parentId ?? null })
    .select("id")
    .single();
  if (error) return { error: "We couldn’t post that. Please try again." };
  revalidatePath("/", "layout");
  return { id: data.id };
}

export async function deleteComment(commentId: string): Promise<{ error?: string }> {
  const { supabase } = await me();
  const { data, error } = await supabase.from("comments").delete().eq("id", commentId).select("id");
  if (error || !data?.length) return { error: "We couldn’t delete that comment." };
  revalidatePath("/", "layout");
  return {};
}
