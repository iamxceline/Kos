"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import type { Preference } from "@/lib/preferences";
import { setPreference } from "../actions";

export function PreferenceSwitch({ name, label, hint, on }: { name: Preference; label: string; hint: string; on: boolean }) {
  const id = useId();
  const [optimistic, setOptimistic] = useOptimistic(on);
  const [, start] = useTransition();
  const [status, setStatus] = useState("");

  return (
    <div className="flex items-center gap-4 py-4">
      <div className="min-w-0 flex-1">
        <p id={`${id}-label`} className="font-semibold">
          {label}
        </p>
        <p id={`${id}-hint`} className="text-sm text-ink-soft">
          {hint}
        </p>
        <p aria-live="polite" className="text-sm font-medium text-olive empty:hidden">
          {status}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={optimistic}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        onClick={() =>
          start(async () => {
            const next = !optimistic;
            setOptimistic(next);
            const r = await setPreference(name, next);
            setStatus(r.error ?? (next ? "On" : "Off"));
          })
        }
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paprika ${
          optimistic ? "bg-olive" : "bg-ink/25"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-1 left-1 h-6 w-6 rounded-full bg-paper shadow transition-transform ${
            optimistic ? "translate-x-6" : ""
          }`}
        />
      </button>
    </div>
  );
}
