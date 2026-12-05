"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker, type PickedPhoto } from "@/components/photo-picker";
import { Button, FormMessage, TextArea } from "@/components/ui";
import { uploadPhoto } from "@/lib/upload";
import { recordRecreation } from "./actions";

export function MadeItForm({ recipeId, userId, authorName }: { recipeId: string; userId: string; authorName: string }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const caption = String(form.get("caption") ?? "").trim();
    const modifications = String(form.get("modifications") ?? "").trim();
    if (!caption && !modifications && photos.length === 0) {
      setError("Add a photo or a few words about how it went.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      const paths: string[] = [];
      for (const [i, p] of photos.entries()) {
        setStatus(`Uploading photo ${i + 1} of ${photos.length}…`);
        paths.push(await uploadPhoto(p.file!, userId));
      }
      setStatus("Saving…");
      const result = await recordRecreation({ recipeId, caption, modifications, photos: paths });
      if (result.error) throw new Error(result.error);
      router.push(`/recipes/${recipeId}#made`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
      setStatus(undefined);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-8">
      <PhotoPicker
        label="Your photos"
        hint="Show the family how it turned out."
        addLabel="Add a photo of your dish"
        photos={photos}
        onChange={setPhotos}
        max={6}
        variant="meal"
      />
      <TextArea
        id="caption"
        name="caption"
        label="How did it go?"
        placeholder="Finally tried this!"
        rows={3}
        maxLength={5000}
      />
      <TextArea
        id="modifications"
        name="modifications"
        label="Did you change anything?"
        hint={`Optional. ${authorName}’s original recipe stays exactly as it is.`}
        placeholder="Added a little more garlic…"
        rows={3}
        maxLength={5000}
      />
      <div className="flex flex-col gap-3">
        {error && <FormMessage>{error}</FormMessage>}
        <p aria-live="polite" className="text-center text-ink-soft empty:hidden">
          {status}
        </p>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Share with the family"}
        </Button>
      </div>
    </form>
  );
}
