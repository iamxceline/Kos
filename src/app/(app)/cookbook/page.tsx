import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Cookbook" };

export default function Page() {
  return (
    <ComingSoon eyebrow="Cookbook" title="Your cookbook">
      Every recipe you share will gather here, alongside the ones you&rsquo;ve saved from family.
    </ComingSoon>
  );
}
