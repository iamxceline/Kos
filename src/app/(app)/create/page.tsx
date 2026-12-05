import type { Metadata } from "next";
import { getCurrentProfile } from "@/lib/supabase/server";
import { RecipeForm } from "./recipe-form";

export const metadata: Metadata = { title: "New recipe" };

export default async function CreatePage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;

  return (
    <div className="px-5 pt-8">
      <p className="eyebrow">New recipe</p>
      <h1 className="mt-2 text-[2.2rem]">What are we cooking?</h1>
      <p className="mt-2 mb-10 text-ink-soft">All Kos needs is a name and the recipe itself. Everything else is up to you.</p>
      <RecipeForm userId={profile.id} />
    </div>
  );
}
