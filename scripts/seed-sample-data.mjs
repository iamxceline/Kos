// Fills a LOCAL Kos database with a sample family: Aunty Celine, Emily and Stembi.
//
//   npx supabase start
//   npm run seed:sample
//
// Everyone signs in with password "kosfamily":
//   celine@kos.example   emily@kos.example   stembi@kos.example
//
// Circles: Celine ↔ Emily, Emily ↔ Stembi. Celine and Stembi are NOT connected
// (Celine has sent Stembi an invitation that is still waiting).
//
// It uses the same API calls as the app, so it also exercises the privacy
// rules. Re-running it replaces the sample accounts.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!URL || !ANON || !SERVICE) {
  console.error("Needs NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(URL)) {
  console.error(`Refusing to load sample data into ${URL}: this is for local development only.`);
  process.exit(1);
}

const PASSWORD = "kosfamily";
const assets = resolve(import.meta.dirname, "../supabase/sample-assets");
const admin = createClient(URL, SERVICE, { auth: { persistSession: false } });
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

const people = {
  celine: { email: "celine@kos.example", username: "auntyceline", display_name: "Aunty Celine",
            bio: "Sunday lunches, strong tea and stronger opinions about gravy." },
  emily: { email: "emily@kos.example", username: "emily", display_name: "Emily",
           bio: "Learning everything Aunty Celine knows, one Sunday at a time." },
  stembi: { email: "stembi@kos.example", username: "stembi", display_name: "Stembi",
            bio: "Keeper of Gogo's recipe tin." },
};

const daysAgo = (d, h = 0) => new Date(Date.now() - d * 864e5 - h * 36e5).toISOString();
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

// 1. Remove previous sample accounts (cascades to everything they made).
const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
for (const u of list.users.filter((u) => u.email?.endsWith("@kos.example"))) {
  const { data: files } = await admin.storage.from("recipe-media").list(u.id);
  if (files?.length) await admin.storage.from("recipe-media").remove(files.map((f) => `${u.id}/${f.name}`));
  await admin.auth.admin.deleteUser(u.id);
}

// 2. Sign everyone up, exactly as the sign-up page does.
for (const [key, p] of Object.entries(people)) {
  const sb = createClient(URL, ANON, opts);
  const data = must(
    await sb.auth.signUp({ email: p.email, password: PASSWORD, options: { data: { username: p.username, display_name: p.display_name } } }),
    `sign up ${key}`,
  );
  if (!data.session) throw new Error("Email confirmation is on; turn it off for local development.");
  p.sb = sb;
  p.id = data.user.id;
  must(await sb.from("profiles").update({ bio: p.bio }).eq("id", p.id).select(), `bio ${key}`);
}
const { celine, emily, stembi } = people;

// 3. Family circles.
must(await celine.sb.rpc("send_invitation", { p_recipient: emily.id }), "invite emily");
const [toEmily] = must(await emily.sb.from("invitations").select("id").eq("status", "pending"), "emily invites");
must(await emily.sb.rpc("accept_invitation", { p_invitation: toEmily.id }), "emily accepts");

const token = must(await emily.sb.rpc("create_invite_link", {}), "emily link");
must(await stembi.sb.rpc("accept_invite_link", { p_token: token }), "stembi accepts link");

must(await celine.sb.rpc("send_invitation", { p_recipient: stembi.id }), "celine invites stembi");

// 4. Recipes.
async function upload(person, file) {
  const path = `${person.id}/${crypto.randomUUID()}.png`;
  must(
    await person.sb.storage.from("recipe-media").upload(path, readFileSync(resolve(assets, file)), { contentType: "image/png" }),
    `upload ${file}`,
  );
  return path;
}

async function publish(person, recipe, when) {
  const id = must(await person.sb.rpc("publish_recipe", recipe), `publish ${recipe.p_title}`);
  must(await admin.from("recipes").update({ created_at: when, updated_at: when }).eq("id", id).select(), "date");
  return id;
}

const malva = await publish(celine, {
  p_title: "Malva pudding",
  p_story: "Copied out of Mama's book the year I left home. The jam stain is from 1988 and I refuse to clean it.",
  p_category: "desserts",
  p_media: [{ path: await upload(celine, "celine-malva-card.png"), kind: "handwritten" }],
}, daysAgo(12, 3));

const dombolo = await publish(stembi, {
  p_title: "Gogo’s dombolo",
  p_story: "Gogo wrote this for me on the back of a calendar page. She never measured anything, so this is the closest we ever got to it on paper.",
  p_category: "baking",
  p_notes: "Use a pot with a tight lid. If you peek, it sinks — Gogo was right about that.",
  p_media: [{ path: await upload(stembi, "gogo-dombolo-card.png"), kind: "handwritten" }],
}, daysAgo(7, 5));

const roast = await publish(celine, {
  p_title: "Sunday roast chicken",
  p_story: "Every Sunday after church, for as long as any of you can remember. The secret is butter under the skin and patience at the end.",
  p_category: "mains",
  p_servings: "4–6",
  p_prep_minutes: 20,
  p_cook_minutes: 90,
  p_notes: "Save the pan juices for gravy. Never throw them away!",
  p_media: [{ path: await upload(celine, "celine-roast-chicken-card.png"), kind: "handwritten" }],
}, daysAgo(5, 2));

const curry = await publish(emily, {
  p_title: "Weeknight butter bean curry",
  p_story: "My Tuesday-night rescue. Twenty-five minutes, one pot, and it tastes like it took all afternoon.",
  p_category: "mains",
  p_servings: "4",
  p_prep_minutes: 10,
  p_cook_minutes: 25,
  p_body: `Fry 1 chopped onion in oil until golden. Add 3 cloves garlic, a thumb of ginger and 2 Tbsp curry powder; cook 1 minute.

Tip in a tin of chopped tomatoes and a tin of coconut milk. Simmer 10 minutes.

Add 2 tins of butter beans (drained) and a big handful of spinach. Simmer until thick. Squeeze of lemon, salt to taste.

Serve with rice or roti.`,
}, daysAgo(3, 6));

await publish(celine, {
  p_title: "Chakalaka for a crowd",
  p_story: "For every braai, every birthday and every funeral. Make double; it disappears.",
  p_category: "sides",
  p_servings: "10",
  p_prep_minutes: 20,
  p_cook_minutes: 30,
  p_ingredients: `2 onions, chopped
3 peppers (red, green, yellow), diced
4 carrots, grated
3 cloves garlic, 1 Tbsp grated ginger
2 Tbsp curry powder
1 tin chopped tomatoes
2 tins baked beans
Chilli to taste`,
  p_instructions: `Soften the onions and peppers in oil.
Add garlic, ginger and curry powder; fry for a minute.
Add carrots and tomatoes; simmer 15 minutes.
Stir in the baked beans and chilli. Simmer 10 more minutes.
Better the next day.`,
}, daysAgo(2, 4));

// 5. Conversation, likes, saves and an "I made this".
async function comment(person, recipe, body, when, parent) {
  const row = must(
    await person.sb.from("comments").insert({ recipe_id: recipe, author_id: person.id, body, parent_id: parent ?? null }).select("id").single(),
    "comment",
  );
  must(await admin.from("comments").update({ created_at: when }).eq("id", row.id).select(), "date");
  return row.id;
}

const q = await comment(emily, roast, "Aunty, what temperature? Mine always comes out dry.", daysAgo(4, 8));
await comment(celine, roast, "200°C, my dear. And you MUST let it rest for 15 minutes. No cheating.", daysAgo(4, 6), q);
await comment(emily, malva, "This was the pudding at every Christmas. I can taste it just reading the card.", daysAgo(11));
await comment(stembi, curry, "Making this tonight. Adding chickpeas because that's all I have!", daysAgo(2, 9));
await comment(emily, dombolo, "Please may I come over the next time you make this?", daysAgo(6, 2));

for (const [person, recipe] of [[emily, roast], [emily, malva], [emily, dombolo], [stembi, curry], [celine, curry]]) {
  must(await person.sb.from("likes").insert({ recipe_id: recipe, user_id: person.id }), "like");
}
must(await emily.sb.from("saved_recipes").insert({ recipe_id: roast, user_id: emily.id }), "save");
must(await emily.sb.from("saved_recipes").insert({ recipe_id: dombolo, user_id: emily.id }), "save");

const made = must(
  await emily.sb.rpc("record_recreation", {
    p_recipe: roast,
    p_caption: "Finally tried this! Rested it for the full 15 minutes like I was told.",
    p_modifications: "Added a little more garlic, as instructed by Stembi.",
  }),
  "recreation",
);
must(await admin.from("recreations").update({ created_at: daysAgo(1, 3) }).eq("id", made).select(), "date");

console.log(`Sample family ready. Log in at http://localhost:3000 with any of:
  celine@kos.example  emily@kos.example  stembi@kos.example   (password: ${PASSWORD})`);
