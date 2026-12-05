import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { getRecipe } from "@/lib/recipe";
import { getCurrentProfile } from "@/lib/supabase/server";
import { RecipeForm } from "../../../create/recipe-form";

export const metadata: Metadata = { title: "Edit recipe" };

export default async function EditRecipePage({ params }: PageProps<"/recipes/[id]/edit">) {
  const [{ id }, viewer] = await Promise.all([params, getCurrentProfile()]);
  if (!viewer) notFound();
  const recipe = await getRecipe(id, viewer.id);
  // Only the author edits; for everyone else this page doesn't exist.
  if (!recipe || recipe.author.id !== viewer.id) notFound();

  return (
    <div className="px-5 pt-4">
      <Link href={`/recipes/${recipe.id}`} className="inline-flex min-h-11 items-center gap-2 text-[0.95rem] text-ink-soft hover:text-ink">
        <ArrowLeftIcon size={20} /> Back to the recipe
      </Link>
      <p className="eyebrow mt-4">Edit recipe</p>
      <h1 className="mt-2 mb-10 text-[2.2rem]">{recipe.title}</h1>
      <RecipeForm userId={viewer.id} recipe={recipe} />
    </div>
  );
}
