import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Notifications" };

export default function Page() {
  return (
    <ComingSoon eyebrow="Notifications" title="Notifications">
      Invitations, comments, likes and &ldquo;I made this&rdquo; updates will appear here.
    </ComingSoon>
  );
}
