"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/** Records "I made this" on a family member's recipe. The database checks access. */
export async function recordRecreation(input: {
  recipeId: string;
  caption: string;
  modifications: string;
  photos: string[];
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_recreation", {
    p_recipe: input.recipeId,
    p_caption: input.caption || null,
    p_modifications: input.modifications || null,
    p_photos: input.photos,
  });
  if (error) {
    return { error: /^(Add a photo|Recipe not found)/.test(error.message) ? error.message : "We couldn’t save that. Please try again." };
  }
  revalidatePath("/", "layout");
  return {};
}
