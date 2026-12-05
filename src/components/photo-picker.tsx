"use client";

import { useEffect, useId, useRef, useState } from "react";

/** A new photo (`file`) or one already saved with the recipe (`path`). */
export type PickedPhoto = { id: string; url: string; file?: File; path?: string };

const isPreview = (url: string) => url.startsWith("blob:");

/**
 * A large, friendly "add photos" control with thumbnails. Works with the phone
 * camera or the photo library. The parent owns the list of photos.
 */
export function PhotoPicker({
  label,
  hint,
  photos,
  onChange,
  addLabel = "Add a photo",
  max = 8,
  variant = "card",
}: {
  label: string;
  hint?: string;
  photos: PickedPhoto[];
  onChange: (photos: PickedPhoto[]) => void;
  addLabel?: string;
  max?: number;
  variant?: "card" | "meal";
}) {
  const inputId = useId();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState("");

  // Free preview memory when photos are removed or the form unmounts.
  const urls = useRef(new Set<string>());
  useEffect(() => {
    photos.forEach((p) => isPreview(p.url) && urls.current.add(p.url));
  }, [photos]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  // Photos picked on a slow connection, before the page finished loading.
  useEffect(() => {
    if (input.current?.files?.length) add(input.current.files);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on first load
  }, []);

  function add(files: FileList | null) {
    if (!files?.length) return;
    const room = max - photos.length;
    const added = Array.from(files)
      .filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name))
      .slice(0, room)
      .map((file) => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) }));
    onChange([...photos, ...added]);
    setAnnouncement(`${added.length} photo${added.length === 1 ? "" : "s"} added`);
    if (input.current) input.current.value = "";
  }

  function remove(id: string, index: number) {
    const photo = photos.find((p) => p.id === id);
    if (photo && isPreview(photo.url)) {
      URL.revokeObjectURL(photo.url);
      urls.current.delete(photo.url);
    }
    onChange(photos.filter((p) => p.id !== id));
    setAnnouncement(`Photo ${index + 1} removed`);
  }

  return (
    <fieldset className="min-w-0">
      <legend className="text-[0.95rem] font-semibold text-ink">{label}</legend>
      {hint && (
        <p id={hintId} className="mt-0.5 text-sm text-ink-soft">
          {hint}
        </p>
      )}

      {photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-3 gap-3">
          {photos.map((p, i) => (
            <li key={p.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview */}
              <img
                src={p.url}
                alt={`Photo ${i + 1}`}
                className={`aspect-square w-full rounded-soft object-cover ${variant === "card" ? "bg-linen" : ""}`}
              />
              <button
                type="button"
                onClick={() => remove(p.id, i)}
                className="absolute -top-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-lg leading-none text-ink shadow-sm hover:text-paprika"
                aria-label={`Remove photo ${i + 1}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      {photos.length < max && (
        <>
          <input
            ref={input}
            id={inputId}
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="peer sr-only"
            aria-describedby={hint ? hintId : undefined}
            onChange={(e) => add(e.target.files)}
          />
          <label
            htmlFor={inputId}
            className={`mt-3 flex cursor-pointer items-center justify-center gap-3 rounded-soft border-[1.5px] border-dashed border-ink/25 bg-paper px-4 text-ink hover:border-paprika hover:text-paprika peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-paprika ${
              photos.length ? "min-h-14" : "min-h-28 flex-col"
            }`}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9Z" />
              <circle cx="12" cy="12.5" r="3.5" />
            </svg>
            <span className="font-semibold">{photos.length ? "Add another" : addLabel}</span>
          </label>
        </>
      )}
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </fieldset>
  );
}
