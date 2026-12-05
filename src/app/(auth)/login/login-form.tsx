"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, FormMessage } from "@/components/ui";
import { logIn, type AuthState } from "../actions";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(logIn, {});

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {notice && !state.error && <FormMessage tone="info">{notice}</FormMessage>}
      {state.error && <FormMessage>{state.error}</FormMessage>}
      <Field
        id="email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
      />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        autoComplete="current-password"
        required
      />
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Opening the kitchen door…" : "Log in"}
      </Button>
      <p className="text-center text-ink-soft">
        New to Kos?{" "}
        <Link href={next === "/" ? "/signup" : `/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-paprika underline underline-offset-4">
          Create your account
        </Link>
      </p>
    </form>
  );
}
