import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { possessive } from "@/lib/format";
import { getRecipe } from "@/lib/recipe";
import { getCurrentProfile } from "@/lib/supabase/server";
import { MadeItForm } from "./made-it-form";

export const metadata: Metadata = { title: "I made this" };

export default async function MadeItPage({ params }: PageProps<"/recipes/[id]/made-it">) {
  const [{ id }, viewer] = await Promise.all([params, getCurrentProfile()]);
  if (!viewer) notFound();
  const recipe = await getRecipe(id, viewer.id);
  if (!recipe) notFound();

  return (
    <div className="px-5 pt-4">
      <Link
        href={`/recipes/${recipe.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-[0.95rem] text-ink-soft hover:text-ink"
      >
        <ArrowLeftIcon size={20} /> Back to the recipe
      </Link>
      <p className="eyebrow mt-4">I made this</p>
      <h1 className="mt-2 text-[2.2rem] leading-tight">
        You made <span className="voice text-paprika">{possessive(recipe.author.display_name)}</span>{" "}
        {recipe.title}
      </h1>
      <p className="mt-2 mb-10 text-ink-soft">
        It’ll appear on the recipe for everyone who can see it, and in your family’s feed.
      </p>
      <MadeItForm recipeId={recipe.id} userId={viewer.id} authorName={recipe.author.display_name} />
    </div>
  );
}
