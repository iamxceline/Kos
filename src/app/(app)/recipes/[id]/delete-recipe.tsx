"use client";

import { useState, useTransition } from "react";
import { Button, FormMessage } from "@/components/ui";
import { deleteRecipe } from "./actions";

export function DeleteRecipe({ id, title }: { id: string; title: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="min-h-11 text-[0.95rem] text-ink-soft underline underline-offset-4 hover:text-paprika"
      >
        Delete this recipe
      </button>
    );
  }
  return (
    <div role="alertdialog" aria-label="Delete this recipe?" className="rounded-soft border-l-[3px] border-paprika bg-paprika/[0.06] p-4">
      <p>
        Delete <strong>{title}</strong>? Its photos, comments and everyone’s “I made this” updates will be
        removed too. This can’t be undone.
      </p>
      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          className="flex-1"
          disabled={pending}
          onClick={() => start(async () => setError((await deleteRecipe(id))?.error))}
        >
          {pending ? "Deleting…" : "Yes, delete"}
        </Button>
        <Button type="button" variant="secondary" className="flex-1" autoFocus onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
      {error && <div className="mt-2"><FormMessage>{error}</FormMessage></div>}
    </div>
  );
}
