// End-to-end walk-through of Kos in a real browser, as a family would use it.
//
//   npx supabase start && npm run seed:sample
//   npm run build && npm start          (in another terminal)
//   npm run test:e2e                    (SHOTS=dir to save screenshots)
//
// A new person, "Gogo", joins through Aunty Celine's invitation link, shares a
// handwritten recipe, and the family cooks it — checking privacy along the way.

import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const assets = resolve(import.meta.dirname, "../supabase/sample-assets");
const run = Date.now().toString(36);
const TITLE = `Umngqusho ${run}`;
const gogo = { email: `gogo.${run}@kos.example`, username: `gogo_${run}`, name: "Gogo" };

if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const browser = await chromium.launch();
const errors = [];
let step = 0;

async function person() {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  return page;
}
async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${String(++step).padStart(2, "0")}-${name}.png`, fullPage: true });
}
async function login(page, email) {
  await page.goto(`${BASE}/login`);
  await page.fill("#email", email);
  await page.fill("#password", "kosfamily");
  await Promise.all([page.waitForURL(`${BASE}/`), page.click("button[type=submit]")]);
}
// Waits (up to 10s) for every image to finish loading; false if any never does.
async function imagesLoaded(page, selector = "main img") {
  await page.waitForLoadState("networkidle");
  return page
    .waitForFunction(
      (sel) => {
        const imgs = [...document.querySelectorAll(sel)];
        return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth > 0);
      },
      selector,
      { timeout: 10_000 },
    )
    .then(() => true, () => false);
}
function ok(label) {
  console.log(`ok - ${label}`);
}

// 1. Celine makes an invitation link.
const celine = await person();
await login(celine, "celine@kos.example");
await celine.goto(`${BASE}/family`);
await celine.getByRole("button", { name: "Create an invitation link" }).click();
const link = (await celine.locator("p.font-mono").textContent()).trim();
assert.match(link, /\/invite\/[A-Za-z0-9_-]+$/);
await shot(celine, "celine-family-with-link");
ok("Celine creates an invitation link");

// 2. Gogo opens it, creates an account, and joins Celine's circle.
const g = await person();
await g.goto(link);
await g.getByText("Aunty Celine").first().waitFor();
await shot(g, "invite-landing");
await g.getByRole("link", { name: "Create my account" }).click();
await g.fill("#display_name", gogo.name);
await g.fill("#username", gogo.username);
await g.fill("#email", gogo.email);
await g.fill("#password", "kosfamily");
await Promise.all([g.waitForURL(/\/invite\//), g.click("button[type=submit]")]);
await Promise.all([g.waitForURL(/\/people\/auntyceline/), g.getByRole("button", { name: /Join Aunty Celine/ }).click()]);
await g.getByText("Welcome to Aunty Celine’s family circle").waitFor();
assert.ok(await g.getByText("Sunday roast chicken").isVisible());
await shot(g, "gogo-sees-celines-cookbook");
ok("Gogo joins through the link and can see Celine's cookbook");

// 3. The link can't be reused.
const stranger = await person();
await stranger.goto(link);
await stranger.getByText("has been used or has expired").waitFor();
ok("Invitation link works only once");

// 4. Gogo shares a handwritten recipe with a meal photo and a story.
await g.goto(`${BASE}/create`);
await shot(g, "create-empty");
await g.click("button[type=submit]");
await g.getByText("Every recipe needs a name.").waitFor();
await g.fill("#title", TITLE);
await g.click("button[type=submit]");
await g.getByText("Add the recipe itself").waitFor();
ok("Create form explains what's missing");
const [cardInput, mealInput] = await g.locator('input[type="file"]').all();
await cardInput.setInputFiles(resolve(assets, "gogo-dombolo-card.png"));
await mealInput.setInputFiles(resolve(assets, "celine-malva-card.png"));
await g.fill("#body", "Soak the samp and beans overnight.\n\nSimmer slowly with an onion until soft and creamy.");
await g.fill("#story", "Nelson Mandela's favourite, and mine.");
await g.selectOption("#category", "mains");
await shot(g, "create-filled");
await Promise.all([g.waitForURL(/\/recipes\/[0-9a-f-]+\?new=1/), g.click("button[type=submit]")]);
const recipeUrl = g.url().replace("?new=1", "");
assert.ok(await imagesLoaded(g), "recipe photos load");
assert.ok(await g.getByText("Published! Your family can see it now.").isVisible());
await shot(g, "gogo-recipe-page");
ok("Gogo publishes a recipe with a handwritten card and a meal photo");

// 5. Celine sees it in her feed and records "I made this".
await celine.goto(`${BASE}/`);
await celine.getByRole("heading", { name: TITLE }).waitFor();
await celine.goto(`${recipeUrl}/made-it`);
await celine.locator('input[type="file"]').setInputFiles(resolve(assets, "celine-roast-chicken-card.png"));
await celine.fill("#caption", "Tasted just like yours!");
await celine.fill("#modifications", "A pinch more salt.");
await Promise.all([celine.waitForURL(new RegExp(`${recipeUrl.split("/").pop()}`)), celine.click("button[type=submit]")]);
await celine.getByText("Tasted just like yours!").waitFor();
assert.ok(await imagesLoaded(celine));
await shot(celine, "recipe-with-made-it");
ok("Celine records 'I made this' with a photo");

// 6. Emily is not connected to Gogo: the recipe is invisible to her, even with the link.
const emily = await person();
await login(emily, "emily@kos.example");
await emily.goto(recipeUrl);
await emily.getByText("Nothing on this plate").waitFor();
const media = await emily.request.get(`${BASE}/media/recipe-media/${await g.locator("main img").first().getAttribute("src").then((s) => s.split("/media/recipe-media/")[1])}`);
assert.equal(media.status(), 404, "Emily can't load Gogo's photo by URL");
ok("Emily can't see Gogo's recipe or photos, even with the links");

// 7. Gogo finds Emily by username and invites her; Emily accepts.
await g.goto(`${BASE}/family`);
await g.fill("#find", "@emily");
await g.getByRole("button", { name: "Find" }).click();
await g.getByRole("button", { name: "Invite" }).click();
await g.getByText("Invitation sent to Emily").waitFor();
await shot(g, "gogo-invites-emily");
await emily.goto(`${BASE}/family`);
await emily.getByText("wants to add you to their family circle").waitFor();
await shot(emily, "emily-invitation-waiting");
await emily.getByRole("button", { name: /Accept Gogo/ }).click();
await emily.getByText(/at your table/).waitFor();
await emily.waitForFunction(() => document.body.innerText.includes("Gogo"));
await emily.goto(recipeUrl);
await emily.getByRole("heading", { name: TITLE, level: 1 }).waitFor();
ok("Gogo invites Emily by username; once accepted, Emily sees the recipe");

// 8. Cookbook search and filters.
await emily.goto(`${BASE}/cookbook?tab=family&q=butter+skin`);
await emily.getByText(/\d+ recipes? · Clear search/).waitFor();
const titles = await emily.locator("main ul li a p.font-display").allTextContents();
assert.ok(titles.includes("Sunday roast chicken"), `search found: ${titles}`);
assert.ok(!titles.includes("Chakalaka for a crowd"), "every word must match");
await emily.goto(`${BASE}/cookbook?tab=family&category=desserts`);
await emily.getByText(/\d+ recipes? · Clear search/).waitFor();
assert.deepEqual(await emily.locator("main ul li a p.font-display").allTextContents(), ["Malva pudding"]);
await emily.goto(`${BASE}/cookbook?tab=saved`);
await shot(emily, "emily-saved");
ok("Cookbook search (all words) and category filter work");

// 9. Gogo edits her profile and adds a photo.
await g.goto(`${BASE}/profile/edit`);
// Picked straight away, even before the page has finished loading.
await g.locator('input[type="file"]').setInputFiles(resolve(assets, "gogo-dombolo-card.png"));
await g.getByAltText("Your new photo").waitFor();
await g.fill("#bio", "Keeper of the old ways.");
await Promise.all([g.waitForURL(/\/profile\?saved=1/), g.getByRole("button", { name: "Save" }).click()]);
await g.getByText("Keeper of the old ways.").waitFor();
assert.ok(await imagesLoaded(g, "main img"), "profile photo loads");
await shot(g, "gogo-profile");
ok("Gogo updates her profile and photo");

// 10. Emily likes and saves Gogo's recipe from her feed.
await emily.goto(`${BASE}/`);
const post = emily.locator("article", { has: emily.getByRole("heading", { name: TITLE }) });
await post.getByRole("button", { name: /^Like/ }).click();
await post.locator('button[aria-pressed="true"]', { hasText: "Liked" }).waitFor();
await post.getByRole("button", { name: /^Save/ }).click();
await emily.getByText("Saved to your cookbook").waitFor();
await emily.waitForLoadState("networkidle");
await shot(emily, "emily-likes-and-saves");
await emily.reload();
assert.equal(await post.getByRole("button", { name: /^Liked/ }).getAttribute("aria-pressed"), "true", "like is saved");
assert.equal(await post.getByRole("button", { name: /^Saved/ }).getAttribute("aria-pressed"), "true", "save is saved");
await emily.goto(`${BASE}/cookbook?tab=saved`);
await emily.getByText(TITLE).waitFor();
ok("Emily likes and saves Gogo's recipe; both stick");

// 11. Share copies a link that only family can open.
await emily.goto(recipeUrl);
await emily.getByRole("button", { name: "Share" }).click();
await emily.getByText("Link copied. Only family on Kos can open it.").waitFor();
assert.equal(await emily.evaluate(() => navigator.clipboard.readText()), recipeUrl);
ok("Share copies the recipe link");

// 12. Emily asks a question; Gogo is notified and replies; Emily is notified.
await emily.getByLabel("Add a comment").fill("How long do you soak the beans?");
await emily.getByRole("button", { name: "Post" }).click();
await emily.getByText("How long do you soak the beans?").waitFor();
await g.goto(`${BASE}/`);
await g.getByRole("link", { name: /Notifications, \d+ unread/ }).waitFor();
await g.goto(`${BASE}/notifications`);
await g.getByText(`commented on your ${TITLE}`).waitFor();
await g.getByText(`liked your ${TITLE}`).waitFor();
await g.getByText(`made your ${TITLE}!`).waitFor();
await g.waitForLoadState("networkidle");
assert.ok(await g.getByRole("heading", { name: "New" }).isVisible(), "new items stay highlighted while open");
await shot(g, "gogo-notifications");
await Promise.all([g.waitForURL(/#c-/), g.getByText(`commented on your ${TITLE}`).click()]);
await g.getByRole("button", { name: "Reply", exact: true }).first().click();
await g.getByLabel("Reply to Emily").fill("Overnight, at least eight hours.");
await g.locator("form", { has: g.getByLabel("Reply to Emily") }).getByRole("button", { name: "Reply" }).click();
await g.getByText("Overnight, at least eight hours.").waitFor();
await g.waitForLoadState("networkidle");
await shot(g, "recipe-conversation");
await g.goto(`${BASE}/`);
assert.equal(await g.getByRole("link", { name: /unread/ }).count(), 0, "seen notifications are marked read");
await emily.goto(`${BASE}/notifications`);
await emily.getByText(`replied to you on ${TITLE}`).waitFor();
ok("Comments and replies work, and notify the right people");

// 13. Unliking takes the notification back; switching likes off stops new ones.
await emily.goto(recipeUrl);
await emily.getByRole("button", { name: /^Liked/ }).click();
await emily.getByRole("button", { name: /^Like\b/ }).waitFor();
await emily.waitForLoadState("networkidle");
await g.goto(`${BASE}/notifications`);
await g.getByText(`commented on your ${TITLE}`).waitFor();
assert.equal(await g.getByText(`liked your ${TITLE}`).count(), 0, "unlike removes the notification");
await g.goto(`${BASE}/notifications/settings`);
await g.getByRole("switch", { name: "Likes" }).click();
await g.getByText("Off", { exact: true }).waitFor();
await shot(g, "notification-settings");
await g.reload();
assert.equal(await g.getByRole("switch", { name: "Likes" }).getAttribute("aria-checked"), "false");
await emily.getByRole("button", { name: /^Like\b/ }).click();
await emily.getByRole("button", { name: /^Liked/ }).waitFor();
await emily.waitForLoadState("networkidle");
await g.goto(`${BASE}/notifications`);
await g.getByText(`commented on your ${TITLE}`).waitFor();
assert.equal(await g.getByText(`liked your ${TITLE}`).count(), 0, "likes switched off");
ok("Unliking and notification settings are respected");

// 14. Gogo edits her recipe: adds a tip and removes the meal photo.
await g.goto(recipeUrl);
const mealSrc = await g.getByRole("img", { name: TITLE, exact: true }).getAttribute("src");
await g.getByRole("link", { name: "Edit recipe" }).click();
await g.locator("#title").waitFor();
assert.equal(await g.locator("#title").inputValue(), TITLE, "form starts with the saved recipe");
await g.locator("fieldset", { hasText: "Photos of the finished dish" }).getByRole("button", { name: "Remove photo 1" }).click();
await g.fill("#notes", "Don’t rush it.");
await shot(g, "edit-recipe");
await Promise.all([g.waitForURL(/\?edited=1/), g.getByRole("button", { name: "Save changes" }).click()]);
await g.getByText("Saved. Your family will see the updated recipe.").waitFor();
await g.getByText("Don’t rush it.").waitFor();
assert.equal(await g.getByRole("img", { name: TITLE, exact: true }).count(), 0, "meal photo removed");
assert.ok(await imagesLoaded(g), "the handwritten card is kept");
assert.equal((await g.request.get(`${BASE}${mealSrc}`)).status(), 404, "removed photo is deleted");
ok("Gogo edits her recipe and removes a photo");

// 15. Emily deletes her question; the reply goes with it.
await emily.goto(recipeUrl);
await emily.locator("li", { hasText: "How long do you soak the beans?" }).getByRole("button", { name: "Delete" }).first().click();
await emily.getByRole("button", { name: "Yes, delete" }).click();
await emily.waitForFunction(() => !document.body.innerText.includes("How long do you soak the beans?"));
assert.equal(await emily.getByText("Overnight, at least eight hours.").count(), 0);
ok("Deleting a comment removes its replies");

// 16. Celine removes Gogo: access ends both ways.
await celine.goto(`${BASE}/family`);
await celine.getByRole("button", { name: "Remove Gogo" }).click();
await celine.getByRole("button", { name: "Yes, remove" }).click();
await celine.waitForFunction(() => !document.body.innerText.includes("@gogo_"));
await celine.goto(recipeUrl);
await celine.getByText("Nothing on this plate").waitFor();
ok("Removing Gogo revokes access immediately");

await browser.close();
assert.deepEqual(errors, [], "no page errors");
console.log("\nAll end-to-end checks passed.");
