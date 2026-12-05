"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui";
import { friendlyDate } from "@/lib/format";
import type { KosNotification } from "@/lib/notifications";
import { markAllRead } from "./actions";

/**
 * Shows notifications split into New and Earlier. Opening the page marks
 * everything read (clearing the badge), but what was new stays highlighted
 * until the person leaves.
 */
export function NotificationList({ items }: { items: KosNotification[] }) {
  const [freshIds] = useState(() => new Set(items.filter((n) => n.unread).map((n) => n.id)));
  useEffect(() => {
    if (freshIds.size) markAllRead();
  }, [freshIds]);

  const fresh = items.filter((n) => freshIds.has(n.id));
  const earlier = items.filter((n) => !freshIds.has(n.id));
  return (
    <>
      {fresh.length > 0 && <Group id="new" title="New" items={fresh} highlight />}
      {earlier.length > 0 && <Group id="earlier" title="Earlier" items={earlier} />}
    </>
  );
}

function Group({ id, title, items, highlight }: { id: string; title: string; items: KosNotification[]; highlight?: boolean }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="eyebrow px-5 pb-2">
        {title}
      </h2>
      <ul className="divide-y divide-line border-y border-line">
        {items.map((n) => (
          <li key={n.id}>
            <Link href={n.href} className={`flex gap-3 px-5 py-4 hover:bg-linen/60 ${highlight ? "bg-paper" : ""}`}>
              <Avatar name={n.actor.display_name} path={n.actor.avatar_path} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block leading-snug">
                  <strong className="font-semibold">{n.actor.display_name}</strong> {n.text}
                </span>
                {n.quote && <span className="voice mt-1 line-clamp-2 block text-ink-soft">“{n.quote}”</span>}
                <span className="mt-1 block text-sm text-ink-soft">
                  <time dateTime={n.created_at}>{friendlyDate(n.created_at)}</time>
                </span>
              </span>
              {highlight && (
                <span className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-paprika">
                  <span className="sr-only">New</span>
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
