import { RecipePost, RecreationPost } from "@/components/feed-post";
import { ButtonLink, EmptyState } from "@/components/ui";
import { getFeed } from "@/lib/feed";
import { getCurrentProfile } from "@/lib/supabase/server";

export default async function HomePage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  const feed = await getFeed(profile.id);

  return (
    <>
      <div className="px-5 pt-8 pb-2">
        <p className="eyebrow">Your family table</p>
        <h1 className="mt-2 text-[2.2rem]">
          What&rsquo;s cooking, <span className="voice text-paprika">{profile.display_name}</span>?
        </h1>
      </div>

      {feed.length === 0 ? (
        <EmptyState
          title="The kitchen is quiet"
          action={<ButtonLink href="/family">Invite your family</ButtonLink>}
        >
          When people in your family circle share recipes or cook something from one, it will appear here.
        </EmptyState>
      ) : (
        <div className="divide-y divide-line">
          {feed.map((item) =>
            item.kind === "recipe" ? (
              <RecipePost key={`r-${item.id}`} recipe={item} />
            ) : (
              <RecreationPost key={`m-${item.id}`} item={item} />
            ),
          )}
          <p className="voice py-10 text-center text-ink-soft">That&rsquo;s everything for now.</p>
        </div>
      )}
    </>
  );
}
