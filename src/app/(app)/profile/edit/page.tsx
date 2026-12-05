import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Edit profile" };

export default async function EditProfilePage() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  return (
    <div className="px-5 pt-4">
      <Link href="/profile" className="inline-flex min-h-11 items-center gap-2 text-[0.95rem] text-ink-soft hover:text-ink">
        <ArrowLeftIcon size={20} /> Profile
      </Link>
      <h1 className="mt-4 mb-8 text-[2.2rem]">Edit your profile</h1>
      <ProfileForm profile={profile} />
    </div>
  );
}
