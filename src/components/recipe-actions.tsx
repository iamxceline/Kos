"use client";

import { useEffect, useOptimistic, useState, useTransition } from "react";
import { setLiked, setSaved } from "@/app/(app)/recipes/social-actions";
import { BookmarkIcon, HeartIcon, ShareIcon } from "./icons";

const base =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full px-2.5 text-[0.95rem] text-ink hover:bg-linen disabled:opacity-60";

/** A heart that fills instantly, then saves; it springs back if saving fails. */
export function LikeButton({
  recipeId,
  liked,
  count,
  showLabel = false,
}: {
  recipeId: string;
  liked: boolean;
  count: number;
  showLabel?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(liked);
  const [, start] = useTransition();
  const [error, setError] = useState<string>();
  const shown = count + (optimistic === liked ? 0 : optimistic ? 1 : -1);

  return (
    <>
      <button
        type="button"
        aria-pressed={optimistic}
        className={`${base} ${optimistic ? "text-paprika" : ""}`}
        onClick={() =>
          start(async () => {
            setError(undefined);
            setOptimistic(!optimistic);
            const r = await setLiked(recipeId, !optimistic);
            if (r.error) setError(r.error);
          })
        }
      >
        <HeartIcon size={22} fill={optimistic ? "currentColor" : "none"} />
        <span className={showLabel ? "" : "sr-only sm:not-sr-only"}>{optimistic ? "Liked" : "Like"}</span>
        {shown > 0 && (
          <span className="text-ink-soft">
            {shown}
            <span className="sr-only"> {shown === 1 ? "like" : "likes"}</span>
          </span>
        )}
      </button>
      {error && <Toast onDone={() => setError(undefined)}>{error}</Toast>}
    </>
  );
}

export function SaveButton({ recipeId, saved, showLabel = false }: { recipeId: string; saved: boolean; showLabel?: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [, start] = useTransition();
  const [message, setMessage] = useState<string>();

  return (
    <>
      <button
        type="button"
        aria-pressed={optimistic}
        className={`${base} ${optimistic ? "text-olive" : ""}`}
        onClick={() =>
          start(async () => {
            const next = !optimistic;
            setOptimistic(next);
            const r = await setSaved(recipeId, next);
            setMessage(r.error ?? (next ? "Saved to your cookbook" : "Removed from your saved recipes"));
          })
        }
      >
        <BookmarkIcon size={22} fill={optimistic ? "currentColor" : "none"} />
        <span className={showLabel ? "" : "sr-only sm:not-sr-only"}>{optimistic ? "Saved" : "Save"}</span>
      </button>
      {message && <Toast onDone={() => setMessage(undefined)}>{message}</Toast>}
    </>
  );
}

/**
 * Shares the recipe's link with the phone's own share sheet (WhatsApp, SMS…),
 * or copies it. The link only opens for people in the author's family circle.
 */
export function ShareButton({ recipeId, title, showLabel = false }: { recipeId: string; title: string; showLabel?: boolean }) {
  const [message, setMessage] = useState<string>();

  async function share() {
    const url = `${window.location.origin}/recipes/${recipeId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `${title} on Kos`, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // they closed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copied. Only family on Kos can open it.");
    } catch {
      setMessage(url);
    }
  }

  return (
    <>
      <button type="button" className={base} onClick={share}>
        <ShareIcon size={22} />
        <span className={showLabel ? "" : "sr-only sm:not-sr-only"}>Share</span>
      </button>
      {message && <Toast onDone={() => setMessage(undefined)}>{message}</Toast>}
    </>
  );
}

/** A short message above the tab bar, read out by screen readers. */
function Toast({ children, onDone }: { children: React.ReactNode; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 3500);
    return () => clearTimeout(t);
  }, [onDone, children]);
  return (
    <p
      role="status"
      className="fixed inset-x-4 bottom-24 z-40 mx-auto max-w-sm rounded-soft bg-ink px-4 py-3 text-center text-[0.95rem] text-paper shadow-lg md:bottom-8"
    >
      {children}
    </p>
  );
}
