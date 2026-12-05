import { ButtonLink, EmptyState, Wordmark } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-6">
      <header className="flex h-20 items-center">
        <Wordmark />
      </header>
      <EmptyState title="Nothing on this plate" action={<ButtonLink href="/">Back to the kitchen</ButtonLink>}>
        This page doesn&rsquo;t exist, or it belongs to someone who isn&rsquo;t in your family circle.
      </EmptyState>
    </div>
  );
}
