import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : "/";
  const notice =
    params.confirm === "done"
      ? "Your email is confirmed. Log in below to step inside."
      : params.confirm === "failed"
        ? "That link has expired or was already used. Please log in."
        : undefined;

  return (
    <div className="pt-6">
      <p className="eyebrow">Welcome back</p>
      <h1 className="mt-3 text-[2.5rem]">Something smells good in here.</h1>
      <p className="mt-3 mb-10 text-ink-soft">Log in to see what your family has been cooking.</p>
      <LoginForm next={next} notice={notice} />
    </div>
  );
}
