import { createClient } from "@/lib/supabase/server";

const BUCKETS = new Set(["recipe-media", "avatars"]);

/**
 * Serves a stored photo to the signed-in visitor, but only if the database's
 * privacy rules allow them to see it. Image URLs are useless to anyone else.
 */
export async function GET(_request: Request, ctx: RouteContext<"/media/[bucket]/[...path]">) {
  const { bucket, path } = await ctx.params;
  if (!BUCKETS.has(bucket)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).download(path.join("/"));
  if (error || !data) return new Response("Not found", { status: 404 });

  return new Response(data, {
    headers: {
      "Content-Type": data.type || "application/octet-stream",
      // Private: browsers may keep it, shared caches and CDNs may not.
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
