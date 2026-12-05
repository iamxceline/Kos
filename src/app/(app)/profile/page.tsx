import type { Metadata } from "next";
import { Avatar, Button, Ornament } from "@/components/ui";
import { getCurrentProfile } from "@/lib/supabase/server";
import { signOut } from "../../(auth)/actions";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;

  return (
    <div className="px-5 pt-10">
      <div className="flex flex-col items-center text-center">
        <Avatar name={profile.display_name} path={profile.avatar_path} size={104} />
        <h1 className="voice mt-5 text-[2.4rem]">{profile.display_name}</h1>
        <p className="mt-1 text-ink-soft">@{profile.username}</p>
        {profile.bio && <p className="mt-4 max-w-sm">{profile.bio}</p>}
      </div>

      <Ornament className="mx-auto my-10 max-w-xs" />

      <section aria-labelledby="account" className="mx-auto max-w-sm">
        <h2 id="account" className="eyebrow">
          Account
        </h2>
        <p className="mt-3 text-ink-soft">
          Editing your profile and photo, your cooking activity and notification settings are coming in the
          next stages.
        </p>
        <form action={signOut} className="mt-8">
          <Button type="submit" variant="secondary" className="w-full">
            Log out
          </Button>
        </form>
      </section>
    </div>
  );
}
