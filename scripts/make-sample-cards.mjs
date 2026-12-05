// Renders the handwritten recipe cards used by the sample data into PNGs in
// supabase/sample-assets/. Only needed if you want to change the cards.
//
//   node scripts/make-sample-cards.mjs

import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // pre-installed globally here; `npm i -D playwright` elsewhere
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const font = (pkg, file) =>
  readFileSync(resolve(root, "node_modules/@fontsource", pkg, "files", file)).toString("base64");

const FONTS = {
  caveat: font("caveat", "caveat-latin-500-normal.woff2"),
  apple: font("homemade-apple", "homemade-apple-latin-400-normal.woff2"),
  pen: font("nanum-pen-script", "nanum-pen-script-latin-400-normal.woff2"),
};

const cards = [
  {
    file: "celine-roast-chicken-card.png",
    font: "caveat",
    size: 30,
    ink: "#23345e",
    paper: "#fffdf6",
    lines: true,
    title: "Sunday Roast Chicken",
    body: [
      "1 chicken (about 1.6kg)",
      "1 lemon, halved",
      "1 whole head of garlic",
      "few sprigs rosemary",
      "butter — be generous!",
      "salt & black pepper",
      "",
      "Rub butter under the skin.",
      "Lemon + garlic inside the bird.",
      "200°C for 1½ hrs, baste twice.",
      "REST 15 min before carving!!",
    ],
    sign: "— C.",
  },
  {
    file: "celine-malva-card.png",
    font: "caveat",
    size: 29,
    ink: "#3b2a22",
    paper: "#f7ecd2",
    lines: false,
    stain: true,
    title: "Malva Pudding",
    body: [
      "1 cup sugar · 2 eggs",
      "1 Tbsp apricot jam",
      "1 cup flour · 1 tsp bicarb",
      "1 Tbsp butter · 1 tsp vinegar",
      "1 cup milk",
      "",
      "Sauce: 1 cup cream, ½ cup butter,",
      "½ cup sugar, ½ cup hot water",
      "",
      "Bake 180° for 45 min.",
      "Pour the sauce over while hot.",
    ],
    sign: "Mama's recipe",
  },
  {
    file: "gogo-dombolo-card.png",
    font: "apple",
    size: 19,
    lineHeight: 40,
    ink: "#1f2c4a",
    paper: "#f3e6c8",
    lines: false,
    stain: true,
    title: "Dombolo",
    body: [
      "4 cups cake flour",
      "1 packet yeast (10g)",
      "2 Tbsp sugar, 1 tsp salt",
      "2 Tbsp oil",
      "warm water till soft",
      "",
      "Knead 10 min. Let it rise",
      "till it is double.",
      "Steam on top of the stew,",
      "lid on, 45 min.",
      "Don't open the lid!",
    ],
    sign: "Gogo",
  },
];

function html(card) {
  const lh = card.lineHeight ?? Math.round(card.size * 1.18);
  const rule = card.lines
    ? `background-image: repeating-linear-gradient(to bottom, transparent 0, transparent ${lh - 1}px, rgb(110 140 175 / .32) ${lh - 1}px, rgb(110 140 175 / .32) ${lh}px); background-position: 0 ${lh * 1.6}px;`
    : "";
  const stain = card.stain
    ? `<div style="position:absolute; right:40px; bottom:70px; width:150px; height:150px; border-radius:50%;
         border: 7px solid rgb(150 100 40 / .10); box-shadow: inset 0 0 20px rgb(150 100 40 / .08);"></div>`
    : "";
  return `<!doctype html><html><head><style>
    @font-face { font-family: hand; src: url(data:font/woff2;base64,${FONTS[card.font]}) format("woff2"); }
    html, body { margin: 0; background: ${card.paper}; }
    .card { position: relative; width: 560px; padding: 34px 40px 40px 72px; box-sizing: border-box;
            font-family: hand; color: ${card.ink}; font-size: ${card.size}px; line-height: ${lh}px;
            background: ${card.paper}; ${rule}
            background-color: ${card.paper};
            box-shadow: inset 0 0 80px rgb(120 90 40 / ${card.stain ? ".22" : ".06"}); }
    .margin { position: absolute; top: 0; bottom: 0; left: 52px; width: 1.5px; background: rgb(214 120 110 / ${card.lines ? ".55" : "0"}); }
    h1 { font-size: 1.45em; line-height: ${lh * 1.6}px; margin: 0; font-weight: normal; transform: rotate(-1deg); }
    p { margin: 0; min-height: ${lh}px; transform: rotate(${card.font === "apple" ? "-0.6" : "-0.3"}deg); }
    .sign { text-align: right; margin-top: ${lh * 0.4}px; padding-right: 20px; }
  </style></head><body><div class="card"><div class="margin"></div>${stain}
    <h1>${card.title}</h1>
    ${card.body.map((l) => `<p>${l}</p>`).join("")}
    <p class="sign">${card.sign}</p>
  </div></body></html>`;
}

const outDir = resolve(root, "supabase/sample-assets");
mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1.6, viewport: { width: 560, height: 400 } });
for (const card of cards) {
  await page.setContent(html(card));
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".card").screenshot({ path: resolve(outDir, card.file) });
  console.log("wrote", card.file);
}
await browser.close();
