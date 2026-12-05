// Privacy tests for Kos.
//
// These sign up three real accounts (Aunty Celine, Emily and Stembi) against a
// running Supabase instance and try to read and write each other's data
// through the same API the app uses. Every rule is checked in the database,
// not in the app.
//
// Run with:  npm run test:privacy   (needs `npx supabase start` first)

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
assert.ok(ANON_KEY, "Set NEXT_PUBLIC_SUPABASE_ANON_KEY (see `npx supabase status`)");

const image = readFileSync(new globalThis.URL("./fixture.png", import.meta.url));
const run = randomUUID().slice(0, 8);

function client() {
  return createClient(URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function signUp(handle, displayName) {
  const sb = client();
  const email = `${handle}.${run}@example.test`;
  const { data, error } = await sb.auth.signUp({
    email,
    password: `pw-${run}-${handle}`,
    options: { data: { username: `${handle}_${run}`, display_name: displayName } },
  });
  assert.ifError(error);
  return { sb, id: data.user.id, email, username: `${handle}_${run}` };
}

async function upload(user, name = `${randomUUID()}.png`) {
  const path = `${user.id}/${name}`;
  const { error } = await user.sb.storage.from("recipe-media").upload(path, image, { contentType: "image/png" });
  assert.ifError(error);
  return path;
}

async function canDownload(user, path) {
  const { data, error } = await user.sb.storage.from("recipe-media").download(path);
  return !error && data != null;
}

async function seesRecipe(user, recipeId) {
  const { data, error } = await user.sb.from("recipes").select("id").eq("id", recipeId);
  assert.ifError(error);
  return data.length === 1;
}

async function feedKinds(user) {
  const { data, error } = await user.sb.from("feed_items").select("kind,item_id").order("created_at", { ascending: false });
  assert.ifError(error);
  return data;
}

let celine, emily, stembi;
let roastId, cardPath, mealPath, recreationId, recreationPhoto;

before(async () => {
  celine = await signUp("celine", "Aunty Celine");
  emily = await signUp("emily", "Emily");
  stembi = await signUp("stembi", "Stembi");
});

test("signing up creates a profile with the family nickname", async () => {
  const { data } = await celine.sb.from("profiles").select("display_name,username").eq("id", celine.id).single();
  assert.equal(data.display_name, "Aunty Celine");
  assert.equal(data.username, celine.username);
});

test("strangers cannot see each other's profiles", async () => {
  const { data } = await stembi.sb.from("profiles").select("id").eq("id", celine.id);
  assert.equal(data.length, 0);
});

test("Celine invites Emily by username; only Emily can see and accept it", async () => {
  const { data: found } = await celine.sb.rpc("find_person", { p_query: "@" + emily.username });
  assert.equal(found[0].id, emily.id);
  assert.equal(found[0].relationship, "none");

  const { data: result, error } = await celine.sb.rpc("send_invitation", { p_recipient: emily.id });
  assert.ifError(error);
  assert.equal(result, "sent");

  const { data: stembiView } = await stembi.sb.from("invitations").select("id");
  assert.equal(stembiView.length, 0, "Stembi must not see other people's invitations");

  // Stembi cannot accept an invitation addressed to Emily.
  const { data: emilyInvites } = await emily.sb.from("invitations").select("id").eq("status", "pending");
  assert.equal(emilyInvites.length, 1);
  const hijack = await stembi.sb.rpc("accept_invitation", { p_invitation: emilyInvites[0].id });
  assert.ok(hijack.error, "Stembi must not be able to accept Emily's invitation");

  // Nor can anyone tamper with invitations or connections directly.
  const tamper = await emily.sb.from("invitations").update({ status: "accepted" }).eq("id", emilyInvites[0].id);
  assert.ok(tamper.error);
  const forged = await stembi.sb.from("connections").insert({ user_a: celine.id, user_b: stembi.id });
  assert.ok(forged.error, "Connections cannot be created directly");

  const { error: acceptError } = await emily.sb.rpc("accept_invitation", { p_invitation: emilyInvites[0].id });
  assert.ifError(acceptError);

  const { data: circle } = await celine.sb.from("family_members").select("member_id");
  assert.deepEqual(circle.map((r) => r.member_id), [emily.id]);
});

test("Emily invites Stembi with a shareable link", async () => {
  const { data: token, error } = await emily.sb.rpc("create_invite_link", {});
  assert.ifError(error);

  // The link page can show who it's from, even before sign-in…
  const { data: preview } = await client().rpc("get_invite_preview", { p_token: token });
  assert.equal(preview[0].sender_display_name, "Emily");
  assert.equal(preview[0].is_valid, true);

  const { error: acceptError } = await stembi.sb.rpc("accept_invite_link", { p_token: token });
  assert.ifError(acceptError);

  // …and it only works once.
  const again = await celine.sb.rpc("accept_invite_link", { p_token: token });
  assert.ok(again.error);
});

test("connections are not transitive: Celine and Stembi are still strangers", async () => {
  const { data: emilyCircle } = await emily.sb.from("family_members").select("member_id");
  assert.deepEqual(new Set(emilyCircle.map((r) => r.member_id)), new Set([celine.id, stembi.id]));

  const { data: stembiCircle } = await stembi.sb.from("family_members").select("member_id");
  assert.deepEqual(stembiCircle.map((r) => r.member_id), [emily.id]);

  // Stembi cannot see who else Emily is connected to.
  const { data: rows } = await stembi.sb.from("connections").select("*");
  assert.equal(rows.length, 1);
});

test("a recipe needs a title and some content, and only your own photos", async () => {
  const empty = await celine.sb.rpc("publish_recipe", { p_title: "Nothing here" });
  assert.match(empty.error?.message ?? "", /recipe itself/);

  const noTitle = await celine.sb.rpc("publish_recipe", { p_title: " ", p_body: "Stuff" });
  assert.ok(noTitle.error);

  const direct = await celine.sb.from("recipes").insert({ author_id: celine.id, title: "Sneaky" });
  assert.ok(direct.error, "Recipes go through publish_recipe only");

  const emilysPhoto = await upload(emily);
  const stolen = await celine.sb.rpc("publish_recipe", {
    p_title: "Borrowed photo",
    p_media: [{ path: emilysPhoto, kind: "handwritten" }],
  });
  assert.ok(stolen.error, "You cannot attach someone else's photo");

  const intoOthersFolder = await stembi.sb.storage
    .from("recipe-media")
    .upload(`${celine.id}/fake.png`, image, { contentType: "image/png" });
  assert.ok(intoOthersFolder.error, "You cannot upload into someone else's folder");
});

test("Celine publishes her roast chicken from a handwritten card", async () => {
  cardPath = await upload(celine);
  mealPath = await upload(celine);
  const { data, error } = await celine.sb.rpc("publish_recipe", {
    p_title: "Sunday roast chicken",
    p_story: "Every Sunday after church.",
    p_media: [
      { path: cardPath, kind: "handwritten" },
      { path: mealPath, kind: "meal" },
    ],
  });
  assert.ifError(error);
  roastId = data;
});

test("Emily (family) sees the recipe, its photos and it in her feed", async () => {
  assert.ok(await seesRecipe(emily, roastId));
  assert.ok(await canDownload(emily, cardPath));
  assert.ok(await canDownload(emily, mealPath));
  const feed = await feedKinds(emily);
  assert.ok(feed.some((f) => f.kind === "recipe" && f.item_id === roastId));
  const { data: media } = await emily.sb.from("recipe_media").select("kind").eq("recipe_id", roastId);
  assert.equal(media.length, 2);
});

test("Stembi (not connected to Celine) cannot see or touch it, even with the link", async () => {
  assert.equal(await seesRecipe(stembi, roastId), false);
  assert.equal(await canDownload(stembi, cardPath), false);
  assert.equal(await canDownload(stembi, mealPath), false);
  assert.equal((await feedKinds(stembi)).length, 0);

  const { data: media } = await stembi.sb.from("recipe_media").select("id").eq("recipe_id", roastId);
  assert.equal(media.length, 0);

  assert.ok((await stembi.sb.from("likes").insert({ recipe_id: roastId, user_id: stembi.id })).error);
  assert.ok((await stembi.sb.from("comments").insert({ recipe_id: roastId, author_id: stembi.id, body: "hi" })).error);
  assert.ok((await stembi.sb.from("saved_recipes").insert({ recipe_id: roastId, user_id: stembi.id })).error);
  assert.ok((await stembi.sb.rpc("record_recreation", { p_recipe: roastId, p_caption: "made it" })).error);
});

test("anonymous visitors see nothing at all", async () => {
  const anon = client();
  for (const table of ["profiles", "recipes", "recipe_media", "comments", "connections", "feed_items"]) {
    const { data } = await anon.from(table).select("*");
    assert.ok(!data || data.length === 0, `anon must not read ${table}`);
  }
  assert.equal(await canDownload({ sb: anon }, cardPath), false);
});

test("Emily likes, comments, saves, and Celine replies", async () => {
  assert.ifError((await emily.sb.from("likes").insert({ recipe_id: roastId, user_id: emily.id })).error);
  assert.ifError((await emily.sb.from("saved_recipes").insert({ recipe_id: roastId, user_id: emily.id })).error);
  const { data: comment, error } = await emily.sb
    .from("comments")
    .insert({ recipe_id: roastId, author_id: emily.id, body: "What oven temperature, Aunty?" })
    .select("id")
    .single();
  assert.ifError(error);
  const reply = await celine.sb
    .from("comments")
    .insert({ recipe_id: roastId, author_id: celine.id, parent_id: comment.id, body: "200°C, my dear." });
  assert.ifError(reply.error);

  // You can't comment as someone else, or change who wrote a recipe.
  const spoof = await emily.sb.from("comments").insert({ recipe_id: roastId, author_id: celine.id, body: "fake" });
  assert.ok(spoof.error);
  const steal = await emily.sb.from("recipes").update({ author_id: emily.id }).eq("id", roastId);
  assert.ok(steal.error);
  const edit = await emily.sb.from("recipes").update({ title: "Emily's chicken" }).eq("id", roastId).select();
  assert.equal(edit.data?.length ?? 0, 0, "Only the author can edit");

  // Saved recipes are private.
  const { data: celineSees } = await celine.sb.from("saved_recipes").select("*");
  assert.equal(celineSees.length, 0);
});

test("Emily records 'I made this'; Stembi still can't see it", async () => {
  recreationPhoto = await upload(emily);
  const { data, error } = await emily.sb.rpc("record_recreation", {
    p_recipe: roastId,
    p_caption: "Finally tried this!",
    p_modifications: "Added a little more garlic, as instructed by Stembi.",
    p_photos: [recreationPhoto],
  });
  assert.ifError(error);
  recreationId = data;

  const { data: onRecipe } = await celine.sb.from("recreations").select("id").eq("recipe_id", roastId);
  assert.equal(onRecipe.length, 1);
  assert.ok(await canDownload(celine, recreationPhoto));

  // Stembi is connected to Emily, but not Celine: no access to the update,
  // its photo, or the original recipe through it.
  const { data: hidden } = await stembi.sb.from("recreations").select("id").eq("id", recreationId);
  assert.equal(hidden.length, 0);
  assert.equal(await canDownload(stembi, recreationPhoto), false);
  assert.equal((await feedKinds(stembi)).length, 0);
  assert.equal(await seesRecipe(stembi, roastId), false);

  // Emily's profile is visible to Stembi, but Celine's isn't via Emily.
  const { data: profiles } = await stembi.sb.from("profiles").select("id");
  assert.deepEqual(new Set(profiles.map((p) => p.id)), new Set([stembi.id, emily.id]));
});

test("notifications reach the right people only", async () => {
  const types = async (u) => (await u.sb.from("notifications").select("type")).data.map((n) => n.type).sort();
  assert.deepEqual(await types(celine), ["invitation_accepted", "recipe_commented", "recipe_liked", "recipe_recreated"]);
  assert.deepEqual(await types(emily), ["comment_replied", "invitation_accepted", "invitation_received", "new_recipe"]);
  assert.deepEqual(await types(stembi), []);
});

test("once Celine and Stembi connect, Stembi sees the recipe and Emily's update", async () => {
  const { data } = await stembi.sb.rpc("find_person", { p_query: celine.email });
  assert.equal(data[0].id, celine.id);
  assert.equal((await stembi.sb.rpc("send_invitation", { p_recipient: celine.id })).data, "sent");
  // Celine inviting back counts as accepting.
  assert.equal((await celine.sb.rpc("send_invitation", { p_recipient: stembi.id })).data, "connected");

  assert.ok(await seesRecipe(stembi, roastId));
  assert.ok(await canDownload(stembi, cardPath));
  assert.ok(await canDownload(stembi, recreationPhoto));
  const feed = await feedKinds(stembi);
  assert.deepEqual(new Set(feed.map((f) => f.kind)), new Set(["recipe", "recreation"]));
});

test("removing a connection revokes access immediately", async () => {
  assert.ifError((await celine.sb.rpc("remove_connection", { p_other: emily.id })).error);

  assert.equal(await seesRecipe(emily, roastId), false);
  assert.equal(await canDownload(emily, cardPath), false);
  const { data: saved } = await emily.sb.from("saved_recipes").select("recipe_id");
  assert.equal(saved.length, 0, "A saved bookmark no longer opens the recipe");
  const { data: notes } = await emily.sb.from("notifications").select("actor_id");
  assert.ok(notes.every((n) => n.actor_id !== celine.id), "Notifications between them are cleared");
  assert.ok((await emily.sb.from("comments").insert({ recipe_id: roastId, author_id: emily.id, body: "?" })).error);

  // Stembi is unaffected.
  assert.ok(await seesRecipe(stembi, roastId));
});

test("email invitations wait for people who haven't joined yet", async () => {
  const email = `gogo.${run}@example.test`;
  const { data, error } = await celine.sb.rpc("invite_by_email", { p_email: email });
  assert.ifError(error);
  assert.equal(data.result, "link");

  const gogo = client();
  const { data: signed } = await gogo.auth.signUp({
    email,
    password: `pw-${run}-gogo`,
    options: { data: { username: `gogo_${run}`, display_name: "Gogo" } },
  });
  assert.ok(signed.user);
  const { data: invites } = await gogo.from("invitations").select("sender_id,status");
  assert.deepEqual(invites, [{ sender_id: celine.id, status: "pending" }]);
  const { data: notes } = await gogo.from("notifications").select("type");
  assert.deepEqual(notes.map((n) => n.type), ["invitation_received"]);
});

test("notification preferences are respected", async () => {
  assert.ifError((await stembi.sb.from("notification_preferences").update({ new_recipes: false }).eq("user_id", stembi.id)).error);
  const { error } = await celine.sb.rpc("publish_recipe", { p_title: "Chakalaka", p_body: "Onions, peppers, beans…" });
  assert.ifError(error);
  const { data } = await stembi.sb.from("notifications").select("type").eq("type", "new_recipe");
  assert.equal(data.length, 0);
});

test("unliking takes back the 'liked your recipe' notification", async () => {
  const likeNotes = async () =>
    (await celine.sb.from("notifications").select("id").eq("type", "recipe_liked").eq("actor_id", stembi.id).eq("recipe_id", roastId)).data;
  assert.ifError((await stembi.sb.from("likes").insert({ recipe_id: roastId, user_id: stembi.id })).error);
  assert.equal((await likeNotes()).length, 1);
  assert.ifError((await stembi.sb.from("likes").delete().eq("recipe_id", roastId).eq("user_id", stembi.id)).error);
  assert.equal((await likeNotes()).length, 0);
});

test("only the author can edit a recipe, and only with their own photos", async () => {
  const edit = (user, fields) =>
    user.sb.rpc("update_recipe", { p_recipe: roastId, p_title: "Sunday roast chicken", ...fields });

  // Family can read it but not change it.
  assert.ok((await edit(stembi, { p_title: "Hacked", p_body: "x" })).error);
  // Nobody can attach someone else's upload.
  const stembiPhoto = await upload(stembi);
  assert.ok((await edit(celine, { p_media: [{ path: stembiPhoto, kind: "handwritten" }] })).error);
  // Removing every photo and all text is refused: a recipe needs content.
  assert.ok((await edit(celine, { p_media: [] })).error);

  // Celine swaps her meal photo for a new one and adds a typed version.
  const newMeal = await upload(celine);
  const { data: removed, error } = await edit(celine, {
    p_body: "Rub with butter under the skin.",
    p_media: [
      { path: cardPath, kind: "handwritten" },
      { path: newMeal, kind: "meal" },
    ],
  });
  assert.ifError(error);
  assert.deepEqual(removed, [mealPath]);
  const { data: media } = await stembi.sb.from("recipe_media").select("storage_path,kind").eq("recipe_id", roastId).order("position");
  assert.deepEqual(media, [
    { storage_path: cardPath, kind: "handwritten" },
    { storage_path: newMeal, kind: "meal" },
  ]);
  assert.equal(await canDownload(stembi, newMeal), true);
  assert.equal(await canDownload(stembi, mealPath), false, "A detached photo is no longer viewable");
  const { data: recipe } = await stembi.sb.from("recipes").select("title,body").eq("id", roastId).single();
  assert.deepEqual(recipe, { title: "Sunday roast chicken", body: "Rub with butter under the skin." });
});
