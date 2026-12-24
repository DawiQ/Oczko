// Store screenshots (1080x1920, Google Play phone, 9:16): a real screen of the
// app (store/screenshots/src, 1080 px wide, without the phone's bars) in a phone
// frame on the wallpaper, with a headline above it.
//   node tools/render-screenshots.js
// Output: store/screenshots/<lang>/NN-<name>.png. Captions: no words from the
// forbidden lists (PLAN.md §9, §12).
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const ROOT = path.join(__dirname, "..");
const data = (file, type) => `data:${type};base64,` + fs.readFileSync(path.join(ROOT, file)).toString("base64");
const FONT = data("node_modules/@expo-google-fonts/brygada-1918/700Bold/Brygada1918_700Bold.ttf", "font/ttf");
const WALL = data("assets/game/wall.webp", "image/webp");
const LAMP = data("assets/game/lamp.webp", "image/webp");

const W = 1080;
const H = 1920;

/** Per language, in store order: the source screen, headline, subline. */
const SHOTS = {
  pl: [
    ["pl-persian", "Dobieram czy starczy?", "Dwa asy? Perskie oczko!"],
    ["pl-lobby", "Osiem postaci przy stole", "Od Zosi do Hrabiego"],
    ["pl-round-end", "Kto bliżej 21, ten wygrywa", "Punkt za każdą rundę"],
    ["pl-bank", "Rodzinnie albo z bankierem", "Grasz według swoich zasad"],
    ["pl-match-end", "Polskie Oczko na punkty", "Bez pieniędzy i bez nagród"],
  ],
  en: [
    ["en-persian", "Draw or stay?", "Closest to 21 wins the round"],
    ["en-lobby", "Eight characters at the table", "From Zoe to the Count"],
    ["en-round-end", "A point for every round", "Two on 21? Both of them score"],
    ["en-wifi", "Play with friends over Wi‑Fi", "No internet, no accounts — just a code"],
    ["en-match-end", "The Polish game of 21", "For points — no money, no prizes"],
  ],
};

/** Polish typography: a one-letter word (z, w, i, a, o, u) never ends a line. */
const glue = (t) => t.replace(/(^|\s)([zwiaouZWIAOU])\s/g, "$1$2\u00a0");

const page = (img, head, sub) => `<!doctype html><html><head><meta charset="utf-8"><style>
  @font-face { font-family: Brygada; src: url("${FONT}"); }
  html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; }
  body { background: url("${LAMP}") 0 0 / 100% 900px no-repeat, url("${WALL}") 0 0 / 504px; font-family: Brygada, serif; }
  .text { position: absolute; top: 92px; left: 60px; right: 60px; text-align: center; }
  h1, p { text-wrap: balance; }
  h1 { margin: 0; font-weight: 700; font-size: 88px; line-height: 1.06; color: #FCF6E9; }
  p { margin: 20px 0 0; font-size: 44px; line-height: 1.2; color: #F6CF82; }
  .phone { position: absolute; left: 50%; top: 420px; transform: translateX(-50%); width: 768px; padding: 14px; border-radius: 64px; background: #1E1A18; box-shadow: 0 34px 70px rgba(0,0,0,0.5); }
  .phone img { display: block; width: 100%; border-radius: 51px; }
</style></head><body>
  <div class="text"><h1>${glue(head)}</h1><p>${glue(sub)}</p></div>
  <div class="phone"><img src="${img}"></div>
</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const tab = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  for (const [lang, shots] of Object.entries(SHOTS)) {
    const dir = path.join(ROOT, "store/screenshots", lang);
    fs.rmSync(dir, { recursive: true, force: true }); // all of it comes from here
    fs.mkdirSync(dir, { recursive: true });
    for (const [i, [name, head, sub]] of shots.entries()) {
      const src = path.join(ROOT, "store/screenshots/src", `${name}.jpg`);
      const img = "data:image/jpeg;base64," + fs.readFileSync(src).toString("base64");
      await tab.setContent(page(img, head, sub));
      await tab.evaluate(() => document.fonts.ready);
      const out = path.join(dir, `${String(i + 1).padStart(2, "0")}-${name.replace(/^[a-z]{2}-/, "")}.png`);
      await tab.screenshot({ path: out });
      console.log(path.relative(ROOT, out));
    }
  }
  await browser.close();
})();
