const DAY = 24 * 60 * 60 * 1000;

/** "Just now", "3 hours ago", "Yesterday", "4 days ago", "12 November", "12 November 2024". */
export function friendlyDate(iso: string, now = new Date()) {
  const date = new Date(iso);
  const diff = now.getTime() - date.getTime();
  if (diff < 60 * 60 * 1000) {
    const mins = Math.max(1, Math.round(diff / 60000));
    return diff < 90 * 1000 ? "Just now" : `${mins} minutes ago`;
  }
  if (diff < DAY && date.getDate() === now.getDate()) {
    const hours = Math.round(diff / (60 * 60 * 1000));
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.round(
    (new Date(now.toDateString()).getTime() - new Date(date.toDateString()).getTime()) / DAY,
  );
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}

/** "Aunty Celine's" — handles names ending in s. */
export function possessive(name: string) {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}

export const CATEGORY_LABELS: Record<string, string> = {
  breakfast: "Breakfast",
  mains: "Mains",
  sides: "Sides",
  soups: "Soups & stews",
  salads: "Salads",
  baking: "Baking",
  desserts: "Desserts",
  snacks: "Snacks",
  drinks: "Drinks",
  sauces: "Sauces & condiments",
  preserves: "Preserves & pickles",
  other: "Other",
};
