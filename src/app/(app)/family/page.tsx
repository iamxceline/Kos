import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Family" };

export default function Page() {
  return (
    <ComingSoon eyebrow="Family" title="Your family circle">
      Soon you&rsquo;ll invite family here by username, email or a link you can send on WhatsApp — and see everyone you&rsquo;re connected to.
    </ComingSoon>
  );
}
