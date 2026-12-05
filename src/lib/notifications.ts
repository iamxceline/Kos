import "server-only";
import type { Person } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

export type NotificationType =
  | "invitation_received"
  | "invitation_accepted"
  | "new_recipe"
  | "recipe_liked"
  | "recipe_commented"
  | "comment_replied"
  | "recipe_recreated";

export type KosNotification = {
  id: string;
  type: NotificationType;
  unread: boolean;
  created_at: string;
  actor: Person;
  /** Plain sentence after the person's name, e.g. "liked your Malva pudding". */
  text: string;
  quote: string | null;
  href: string;
};

const PERSON = "id, username, display_name, avatar_path";

/**
 * The signed-in person's notifications, newest first. Recipe titles and comments
 * are read through the normal privacy rules, so anything they can no longer see
 * (a removed connection, a deleted recipe) quietly drops out.
 */
export async function getNotifications(limit = 60): Promise<KosNotification[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select(
      `id, type, read_at, created_at, recipe_id, comment_id, invitation_id,
       actor:profiles!notifications_actor_id_fkey(${PERSON}),
       recipe:recipes(id, title),
       comment:comments(id, body),
       invitation:invitations(status)`,
    )
    .order("created_at", { ascending: false })
    .limit(limit);

  type Row = {
    id: string;
    type: NotificationType;
    read_at: string | null;
    created_at: string;
    recipe_id: string | null;
    comment_id: string | null;
    actor: Person | null;
    recipe: { id: string; title: string } | null;
    comment: { id: string; body: string } | null;
    invitation: { status: string } | null;
  };

  const out: KosNotification[] = [];
  for (const n of (data ?? []) as unknown as Row[]) {
    if (!n.actor) continue;
    if (n.recipe_id && !n.recipe) continue;
    const recipe = n.recipe ? `/recipes/${n.recipe.id}` : "";
    const base = { id: n.id, type: n.type, unread: !n.read_at, created_at: n.created_at, actor: n.actor, quote: null };
    const title = n.recipe?.title ?? "";
    switch (n.type) {
      case "invitation_received":
        out.push({
          ...base,
          text:
            n.invitation?.status === "pending"
              ? "wants to add you to their family circle"
              : "invited you to their family circle",
          href: "/family",
        });
        break;
      case "invitation_accepted":
        out.push({ ...base, text: "accepted your invitation. You’re family now.", href: `/people/${n.actor.username}` });
        break;
      case "new_recipe":
        out.push({ ...base, text: `shared a new recipe: ${title}`, href: recipe });
        break;
      case "recipe_liked":
        out.push({ ...base, text: `liked your ${title}`, href: recipe });
        break;
      case "recipe_commented":
        if (!n.comment) continue;
        out.push({ ...base, text: `commented on your ${title}`, quote: n.comment.body, href: `${recipe}#c-${n.comment.id}` });
        break;
      case "comment_replied":
        if (!n.comment) continue;
        out.push({
          ...base,
          text: `replied to you on ${title}`,
          quote: n.comment.body,
          href: `${recipe}#c-${n.comment.id}`,
        });
        break;
      case "recipe_recreated":
        out.push({ ...base, text: `made your ${title}!`, href: `${recipe}#made` });
        break;
    }
  }
  return out;
}
