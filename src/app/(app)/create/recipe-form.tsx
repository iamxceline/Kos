"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PhotoPicker, type PickedPhoto } from "@/components/photo-picker";
import { Button, Field, FormMessage, Select, TextArea, mediaUrl } from "@/components/ui";
import { CATEGORY_LABELS } from "@/lib/format";
import { uploadPhoto } from "@/lib/upload";
import { publishRecipe, updateRecipe } from "./actions";

/** The fields of a saved recipe, when the form is used to edit one. */
export type EditableRecipe = {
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
  cards: string[];
  meals: string[];
};

const saved = (paths: string[] = []): PickedPhoto[] =>
  paths.map((path) => ({ id: path, path, url: mediaUrl("recipe-media", path) }));

export function RecipeForm({ userId, recipe }: { userId: string; recipe?: EditableRecipe }) {
  const router = useRouter();
  const editing = !!recipe;
  const [cards, setCards] = useState<PickedPhoto[]>(() => saved(recipe?.cards));
  const [meals, setMeals] = useState<PickedPhoto[]>(() => saved(recipe?.meals));
  const [structured, setStructured] = useState(!!(recipe?.ingredients || recipe?.instructions));
  // A recipe can have both free text and separate fields; never hide saved text.
  const showBody = !structured || !!recipe?.body;
  const [carriedText, setCarriedText] = useState("");

  // Switching to separate fields carries anything already typed into "Method".
  function switchToStructured() {
    const body = document.getElementById("body") as HTMLTextAreaElement | null;
    setCarriedText(body?.value ?? "");
    if (body) body.value = "";
    setStructured(true);
    requestAnimationFrame(() => document.getElementById("ingredients")?.focus());
  }
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [titleError, setTitleError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);

  function fail(message: string) {
    setError(message);
    setBusy(false);
    setStatus(undefined);
    requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();

    const title = text("title");
    const body = text("body");
    const ingredients = text("ingredients");
    const instructions = text("instructions");
    setError(undefined);
    setTitleError(title ? undefined : "Every recipe needs a name.");
    if (!title) {
      document.getElementById("title")?.focus();
      return;
    }
    if (!body && !ingredients && !instructions && cards.length === 0) {
      fail("Add the recipe itself: a photo of it, or type it in. Either is perfect.");
      return;
    }

    setBusy(true);
    try {
      const all = [
        ...cards.map((p) => ({ p, kind: "handwritten" as const })),
        ...meals.map((p) => ({ p, kind: "meal" as const })),
      ];
      const media: { path: string; kind: "handwritten" | "meal" }[] = [];
      const uploads = all.filter(({ p }) => p.file).length;
      let uploaded = 0;
      for (const { p, kind } of all) {
        if (p.path) {
          media.push({ path: p.path, kind });
          continue;
        }
        setStatus(`Uploading photo ${++uploaded} of ${uploads}…`);
        media.push({ path: await uploadPhoto(p.file!, userId), kind });
      }
      setStatus(editing ? "Saving your changes…" : "Adding it to your cookbook…");
      const fields = {
        title,
        body,
        ingredients,
        instructions,
        story: text("story"),
        notes: text("notes"),
        servings: text("servings"),
        prep_minutes: text("prep") ? Number(text("prep")) : null,
        cook_minutes: text("cook") ? Number(text("cook")) : null,
        category: text("category"),
        media,
      };
      if (recipe) {
        const result = await updateRecipe(recipe.id, fields);
        if (result.error) return fail(result.error);
        setStatus("Saved!");
        router.push(`/recipes/${recipe.id}?edited=1`);
        return;
      }
      const result = await publishRecipe(fields);
      if (result.error || !result.id) return fail(result.error ?? "Something went wrong.");
      setStatus("Published!");
      router.push(`/recipes/${result.id}?new=1`);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-10">
      <Field
        id="title"
        name="title"
        label="What’s it called?"
        placeholder="Gogo’s dombolo"
        required
        maxLength={140}
        defaultValue={recipe?.title}
        error={titleError}
      />

      <section aria-labelledby="the-recipe" className="flex flex-col gap-6">
        <div>
          <h2 id="the-recipe" className="voice text-[1.5rem]">
            The recipe
          </h2>
          <p className="mt-1 text-ink-soft">
            However suits you: snap a handwritten card or notebook page, type it out — or both.
          </p>
        </div>

        <PhotoPicker
          label="Photo of the recipe"
          hint="A recipe card, a notebook page, the back of an envelope. The original handwriting is kept just as it is."
          addLabel="Take or choose a photo"
          photos={cards}
          onChange={setCards}
        />

        <div className={showBody ? "flex flex-col gap-6" : "hidden"}>
          <TextArea
            id="body"
            name="body"
            label={structured ? "In your own words" : "Or type the recipe"}
            hint="Just write it the way you’d tell it."
            rows={8}
            maxLength={20000}
            defaultValue={recipe?.body ?? undefined}
          />
          {!structured && (
          <button
            type="button"
            onClick={switchToStructured}
            className="-mt-3 self-start text-[0.95rem] font-semibold text-paprika underline underline-offset-4"
          >
            Prefer separate ingredients and method?
          </button>
          )}
        </div>
        {structured && (
          <>
            <TextArea
              id="ingredients"
              name="ingredients"
              label="Ingredients"
              hint="One per line."
              rows={6}
              maxLength={10000}
              defaultValue={recipe?.ingredients ?? undefined}
            />
            <TextArea
              id="instructions"
              name="instructions"
              label="Method"
              rows={8}
              maxLength={20000}
              defaultValue={recipe?.instructions ?? carriedText}
            />
            <div className="grid grid-cols-3 gap-3">
              <Field id="prep" name="prep" label="Prep (mins)" type="number" inputMode="numeric" min={0} defaultValue={recipe?.prep_minutes ?? undefined} />
              <Field id="cook" name="cook" label="Cook (mins)" type="number" inputMode="numeric" min={0} defaultValue={recipe?.cook_minutes ?? undefined} />
              <Field id="servings" name="servings" label="Serves" maxLength={40} placeholder="4–6" defaultValue={recipe?.servings ?? undefined} />
            </div>
          </>
        )}
      </section>

      <PhotoPicker
        label="Photos of the finished dish"
        hint="Optional. Natural light by a window works beautifully."
        addLabel="Add a photo of the food"
        photos={meals}
        onChange={setMeals}
        variant="meal"
      />

      <TextArea
        id="story"
        name="story"
        label="The story behind it"
        hint="Optional. Who taught you? When do you make it? What does it remind you of?"
        rows={4}
        maxLength={5000}
        defaultValue={recipe?.story ?? undefined}
      />

      <TextArea
        id="notes"
        name="notes"
        label="Notes and tips"
        hint="Optional. Substitutions, warnings, “don’t open the lid!”"
        rows={3}
        maxLength={5000}
        defaultValue={recipe?.notes ?? undefined}
      />

      <Select id="category" name="category" label="Kind of dish (optional)" defaultValue={recipe?.category ?? ""}>
        <option value="">Choose…</option>
        {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </Select>

      <div className="flex flex-col gap-3" ref={errorRef}>
        {error && <FormMessage>{error}</FormMessage>}
        <p aria-live="polite" className="text-center text-ink-soft empty:hidden">
          {status}
        </p>
        <Button type="submit" disabled={busy}>
          {busy ? (editing ? "Saving…" : "Publishing…") : editing ? "Save changes" : "Share with my family"}
        </Button>
        <p className="text-center text-sm text-ink-soft">
          {editing ? "Your family will see the updated version." : "Only people in your family circle will see it."}
        </p>
      </div>
    </form>
  );
}
