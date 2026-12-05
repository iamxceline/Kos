import type { Metadata } from "next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Join Kos" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";

  return (
    <div className="pt-6">
      <p className="eyebrow">Join Kos</p>
      <h1 className="mt-3 text-[2.5rem]">Pull up a chair.</h1>
      <p className="mt-3 mb-10 text-ink-soft">
        Kos is private. Only the people you invite into your family circle will ever see your recipes.
      </p>
      <SignupForm next={next} />
    </div>
  );
}
