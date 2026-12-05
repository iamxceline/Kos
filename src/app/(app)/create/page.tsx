import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "New recipe" };

export default function Page() {
  return (
    <ComingSoon eyebrow="New recipe" title="Share a recipe">
      Soon you&rsquo;ll be able to photograph a handwritten card, type a recipe, or both — and add pictures of the finished dish.
    </ComingSoon>
  );
}
