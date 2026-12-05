"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button, Field, FormMessage } from "@/components/ui";
import { signUp, type AuthState } from "../actions";

export function SignupForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signUp, {});
  const e = state.fieldErrors ?? {};
  const v = state.values ?? {};

  if (state.info) {
    return <FormMessage tone="info">{state.info}</FormMessage>;
  }

  return (
    <form action={action} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <FormMessage>{state.error}</FormMessage>}
      <Field
        id="display_name"
        name="display_name"
        label="What does your family call you?"
        hint="Aunty Celine, Gogo, Mama, Em… This is the name everyone will see."
        autoComplete="nickname"
        required
        maxLength={60}
        defaultValue={v.display_name}
        error={e.display_name}
      />
      <Field
        id="username"
        name="username"
        label="Username"
        hint="So family can find you, e.g. @auntyceline"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        maxLength={30}
        defaultValue={v.username}
        error={e.username}
      />
      <Field
        id="email"
        name="email"
        type="email"
        label="Email"
        hint="Never shown to anyone. Family can use it to invite you."
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={v.email}
        error={e.email}
      />
      <Field
        id="password"
        name="password"
        type="password"
        label="Password"
        hint="At least 8 characters."
        autoComplete="new-password"
        required
        minLength={8}
        error={e.password}
      />
      <Button type="submit" disabled={pending} className="mt-2">
        {pending ? "Setting your place at the table…" : "Join Kos"}
      </Button>
      <p className="text-center text-ink-soft">
        Already have an account?{" "}
        <Link href={next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="font-semibold text-paprika underline underline-offset-4">
          Log in
        </Link>
      </p>
    </form>
  );
}
