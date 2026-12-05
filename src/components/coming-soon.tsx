import { EmptyState } from "./ui";

/** Placeholder for screens that are planned but not built yet. */
export function ComingSoon({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <>
      <div className="px-5 pt-8">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 text-[2.2rem]">{title}</h1>
      </div>
      <EmptyState title="Still simmering">{children}</EmptyState>
    </>
  );
}
