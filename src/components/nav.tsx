"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { CookbookIcon, FamilyIcon, HomeIcon, PlusIcon, ProfileIcon } from "./icons";

const TABS = [
  { href: "/", label: "Home", Icon: HomeIcon },
  { href: "/family", label: "Family", Icon: FamilyIcon },
  { href: "/create", label: "Create", Icon: PlusIcon },
  { href: "/cookbook", label: "Cookbook", Icon: CookbookIcon },
  { href: "/profile", label: "Profile", Icon: ProfileIcon },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

/** Bottom tab bar on phones. */
export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavView pathname="" />}>
      <BottomNavLive />
    </Suspense>
  );
}

function BottomNavLive() {
  return <BottomNavView pathname={usePathname()} />;
}

function BottomNavView({ pathname }: { pathname: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ href, label, Icon }) => {
          const active = isActive(pathname, href);
          const create = href === "/create";
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-[0.72rem] font-semibold tracking-wide ${
                  active ? "text-paprika" : "text-ink-soft hover:text-ink"
                }`}
              >
                {create ? (
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full ${
                      active ? "bg-paprika-deep" : "bg-paprika"
                    } text-paper`}
                  >
                    <Icon size={20} strokeWidth={2} />
                  </span>
                ) : (
                  <Icon size={24} strokeWidth={active ? 2 : 1.6} />
                )}
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The same five destinations, as a row of links in the header on wider screens. */
export function TopNav() {
  return (
    <Suspense fallback={<TopNavView pathname="" />}>
      <TopNavLive />
    </Suspense>
  );
}

function TopNavLive() {
  return <TopNavView pathname={usePathname()} />;
}

function TopNavView({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex items-center gap-1">
        {TABS.map(({ href, label }) => {
          const active = isActive(pathname, href);
          if (href === "/create") {
            return (
              <li key={href} className="ml-2">
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-paprika px-4 text-[0.95rem] font-semibold text-paper hover:bg-paprika-deep"
                >
                  <PlusIcon size={18} strokeWidth={2} />
                  New recipe
                </Link>
              </li>
            );
          }
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-[0.95rem] font-semibold ${
                  active ? "bg-linen text-ink" : "text-ink-soft hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
