import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/ui";
import { getNotifications } from "@/lib/notifications";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const items = await getNotifications();

  return (
    <div className="pt-8">
      <div className="flex items-end justify-between gap-4 px-5">
        <div>
          <p className="eyebrow">Notifications</p>
          <h1 className="mt-2 text-[2.2rem]">What you missed</h1>
        </div>
        <Link
          href="/notifications/settings"
          className="min-h-11 content-center text-[0.95rem] font-semibold text-paprika underline underline-offset-4"
        >
          Settings
        </Link>
      </div>

      {items.length === 0 ? (
        <EmptyState title="All quiet">
          When family invite you, like your recipes, comment or cook something you shared, you’ll hear about it here.
        </EmptyState>
      ) : (
        <NotificationList items={items} />
      )}
    </div>
  );
}
