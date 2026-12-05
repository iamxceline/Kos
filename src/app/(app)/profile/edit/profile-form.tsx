"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Avatar, Button, Field, FormMessage, TextArea } from "@/components/ui";
import type { Profile } from "@/lib/supabase/server";
import { uploadPhoto } from "@/lib/upload";
import { updateProfile, type ProfileResult } from "../actions";

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const fileId = useId();
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ProfileResult>({});
  const [name, setName] = useState(profile.display_name);
  const fileInput = useRef<HTMLInputElement>(null);

  function choose(file: File | undefined) {
    if (!file) return;
    setPhoto({ file, url: URL.createObjectURL(file) });
    setRemovePhoto(false);
    // Clear the input so choosing the same photo again still registers.
    if (fileInput.current) fileInput.current.value = "";
  }

  // A photo picked on a slow connection, before the page finished loading.
  useEffect(() => {
    choose(fileInput.current?.files?.[0]);
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setResult({});
    try {
      let avatar_path: string | null | undefined;
      if (photo) avatar_path = await uploadPhoto(photo.file, profile.id, "avatars");
      else if (removePhoto) avatar_path = null;
      const r = await updateProfile({
        display_name: String(form.get("display_name") ?? ""),
        username: String(form.get("username") ?? ""),
        bio: String(form.get("bio") ?? ""),
        avatar_path,
      });
      setResult(r);
      if (r.ok) router.push("/profile?saved=1");
      else setBusy(false);
    } catch (e) {
      setResult({ error: e instanceof Error ? e.message : "Something went wrong." });
      setBusy(false);
    }
  }

  const showExisting = !photo && !removePhoto && profile.avatar_path;
  const e = result.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-7">
      <div className="flex flex-col items-center gap-4">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- local preview
          <img src={photo.url} alt="Your new photo" className="h-28 w-28 rounded-full object-cover" />
        ) : (
          <Avatar name={name || "?"} path={showExisting ? profile.avatar_path : null} size={112} />
        )}
        <div className="flex gap-4">
          <input
            ref={fileInput}
            id={fileId}
            type="file"
            accept="image/*,.heic,.heif"
            className="peer sr-only"
            onChange={(ev) => choose(ev.target.files?.[0])}
          />
          <label
            htmlFor={fileId}
            className="min-h-11 cursor-pointer content-center font-semibold text-paprika underline underline-offset-4 peer-focus-visible:outline-2 peer-focus-visible:outline-paprika"
          >
            {profile.avatar_path || photo ? "Change photo" : "Add a photo"}
          </label>
          {(photo || showExisting) && (
            <button
              type="button"
              onClick={() => {
                setPhoto(null);
                setRemovePhoto(true);
              }}
              className="min-h-11 text-ink-soft underline underline-offset-4"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <Field
        id="display_name"
        name="display_name"
        label="What does your family call you?"
        defaultValue={profile.display_name}
        onChange={(ev) => setName(ev.target.value)}
        maxLength={60}
        required
        error={e.display_name}
      />
      <Field
        id="username"
        name="username"
        label="Username"
        hint="How family find you on Kos."
        defaultValue={profile.username}
        autoCapitalize="none"
        spellCheck={false}
        maxLength={30}
        required
        error={e.username}
      />
      <TextArea
        id="bio"
        name="bio"
        label="A line about you"
        hint="Optional. What do you love to cook?"
        defaultValue={profile.bio ?? ""}
        rows={3}
        maxLength={280}
        error={e.bio}
      />

      {result.error && <FormMessage>{result.error}</FormMessage>}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}
