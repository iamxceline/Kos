import Link from "next/link";
import { Suspense } from "react";
import { BellIcon, MessageIcon } from "@/components/icons";
import { BottomNav, TopNav } from "@/components/nav";
import { Wordmark } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

async function NotificationBellWithCount() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  return <NotificationBell unread={count ?? 0} />;
}

function NotificationBell({ unread }: { unread: number }) {
  return (
    <Link
      href="/notifications"
      className="relative flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-linen"
    >
      <BellIcon />
      <span className="sr-only">
        Notifications{unread ? `, ${unread} unread` : ""}
      </span>
      {!!unread && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-paprika px-1 text-[0.68rem] font-bold text-paper"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}

// Signed-out visitors never reach this layout: the proxy sends them to /welcome.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-line/70 bg-cream/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-5">
          <Link href="/" aria-label="Kos, home">
            <Wordmark />
          </Link>
          <TopNav />
          <div className="flex items-center gap-1">
            <Link
              href="/messages"
              className="flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-linen"
            >
              <MessageIcon />
              <span className="sr-only">Messages</span>
            </Link>
            <Suspense fallback={<NotificationBell unread={0} />}>
              <NotificationBellWithCount />
            </Suspense>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-xl pb-28 md:pb-16">
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
