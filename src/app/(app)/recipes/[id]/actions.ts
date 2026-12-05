"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Deletes a recipe (author only — the database refuses anyone else) and its photos. */
export async function deleteRecipe(id: string) {
  const supabase = await createClient();
  const { data: media } = await supabase.from("recipe_media").select("storage_path").eq("recipe_id", id);
  const { data, error } = await supabase.from("recipes").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "We couldn’t delete this recipe." };
  if (media?.length) {
    // Only the author's own files: storage rules refuse anything else.
    await supabase.storage.from("recipe-media").remove(media.map((m) => m.storage_path));
  }
  revalidatePath("/", "layout");
  redirect("/cookbook");
}
