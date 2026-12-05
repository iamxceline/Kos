import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Messages" };

export default function Page() {
  return (
    <ComingSoon eyebrow="Messages" title="Messages">
      Private messages between family members are planned for the next phase of Kos.
    </ComingSoon>
  );
}
