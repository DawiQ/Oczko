// Renders the app icon, Android's adaptive icon (foreground + background), the
// splash icon and the store graphics (icon 512, feature graphics) with
// headless Chromium (Playwright):
//   node tools/render-art.js   (part of `npm run art`; after the other three:
//   the feature graphic uses their drawings)
//
// The icon is the name of the game: "perskie oczko" is a pair of aces, and a
// wink. Two aces on the tablecloth, one eye open and one shut.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "..");
const data = (file, type) => `data:${type};base64,` + fs.readFileSync(path.join(OUT, file)).toString("base64");
const FONT = data("node_modules/@expo-google-fonts/brygada-1918/700Bold/Brygada1918_700Bold.ttf", "font/ttf");

const INK = "#1E1A18";
const PAPER = "#FCF6E9";
const RED = "#C2392B";
const OCHRE = "#E0A136";
const BLUE = "#28507C";
const CLOTH = "#24503F";
const WALL = "#6E2F2A";

const HEART = "M0 42C-9 28-45 7-45-17C-45-35-32-44-20-44C-9-44-2-37 0-27C2-37 9-44 20-44C32-44 45-35 45-17C45 7 9 28 0 42Z";
const SPADE = "M0-47C7-30 44-12 44 13C44 28 33 35 22 35C13 35 7 30 4 23Q5 36 15 45H-15Q-5 36-4 23C-7 30-13 35-22 35C-33 35-44 28-44 13C-44-12-7-30 0-47Z";

const eye = `<path d="M-29 0Q0-28 29 0Q0 26-29 0Z" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><circle cy="-1" r="11.5" fill="${BLUE}"/><circle cy="-1" r="5.5" fill="${INK}"/><circle cx="4" cy="-5" r="2.6" fill="${PAPER}"/>`;
const wink = `<path d="M-27-2Q0 19 27-2" stroke="${PAPER}" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-19 7l-6 9M-7 11l-3 11M7 11l3 11M19 7l6 9" stroke="${PAPER}" stroke-width="5" stroke-linecap="round"/>`;

/** An ace, bold enough for 48 px: no corners, a big suit with an eye. */
const ace = (x, y, rot, suit, color, face, dy) => `<g transform="translate(${x} ${y}) rotate(${rot})">
  <rect x="-70" y="-98" width="140" height="204" rx="15" fill="${INK}" opacity=".35"/>
  <rect x="-70" y="-104" width="140" height="204" rx="15" fill="${PAPER}" stroke="${INK}" stroke-width="7"/>
  <path d="${suit}" transform="translate(0 -2) scale(1.38)" fill="${color}"/><g transform="translate(0 ${dy})">${face}</g></g>`;

/** Both aces round (0, 0): about 270 × 240. */
const aces = ace(-62, 3, -11, HEART, RED, eye, -11) + ace(62, 0, 10, SPADE, INK, wink, 6);

/** The tablecloth: its weave, and light from above. */
const cloth = (w, h, step) =>
  `<defs><pattern id="w" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M0 ${step * 0.85}H${step}" stroke="#000" stroke-width="${step * 0.3}" opacity=".1"/><path d="M${step * 0.85} 0V${step}" stroke="#fff" stroke-width="${step * 0.3}" opacity=".04"/></pattern>
  <radialGradient id="l" cx=".5" cy=".4" r=".75"><stop offset="0" stop-color="#FFD99A" stop-opacity=".2"/><stop offset="1" stop-color="#FFD99A" stop-opacity="0"/></radialGradient></defs>
  <rect width="${w}" height="${h}" fill="${CLOTH}"/><rect width="${w}" height="${h}" fill="url(#w)"/><rect width="${w}" height="${h}" fill="url(#l)"/>`;

/** "Oczko" with the eyes (262 × 84), as in the lobby (tools/render-game-art.js). */
const logo = `<text x="70" y="67" font-family="Brygada" font-size="78" letter-spacing="-1" fill="${PAPER}">czk</text>
  <circle cx="37" cy="41" r="33" fill="${PAPER}"/><path d="M12 42Q37 14 62 42Q37 68 12 42Z" fill="${INK}"/><circle cx="37" cy="41" r="11.5" fill="${OCHRE}"/><circle cx="37" cy="41" r="5" fill="${INK}"/>
  <circle cx="225" cy="49" r="25" fill="${PAPER}"/><path d="M210 47Q225 61 240 47M214 53l-3 5M225 56v6M236 53l3 5" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;

/** The feature graphic's subtitle per store language (store/listing-*.md). */
const FEATURE_SUBTITLES = {
  pl: "polska gra w karty do 21",
  en: "the Polish game of 21",
  de: "das polnische 17 und 4",
  cs: "polská hra 21 · Oko bere",
  sk: "poľská hra 21 · Oko berie",
  hu: "a lengyel huszonegy",
  uk: "польська гра в 21",
  ru: "польская игра в 21",
  sh: "poljska igra 21 · ajnc",
};

const img = (file, x, y, w, h) => `<image href="${data(file, "image/webp")}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`;

/** The home table (1024 × 500): the family behind it, the name on the wall. */
function feature(subtitle) {
  const EDGE = 372;
  const wall = [0, 1, 2].map((i) => [0, 1].map((j) => img("assets/game/wall.webp", i * 380, j * 380, 380.5, 380.5)).join("")).join("");
  const hem = [0, 1].map((i) => img("assets/game/hem-weave.webp", i * 648, EDGE + 14, 648, 60)).join("");
  const people = [["hela", "win", 470], ["witek", "win", 640], ["hrabia", "calm", 812]]
    .map(([who, face, x], i) => img(`assets/people/${who}-${face}.webp`, x, EDGE + 6 - (i === 1 ? 232 : 224), i === 1 ? 227 : 219, i === 1 ? 232 : 224))
    .join("");
  return `${wall}${img("assets/game/lamp.webp", 0, 0, 1024, 420)}
    ${people}
    <rect y="${EDGE}" width="1024" height="130" fill="${CLOTH}"/><rect y="${EDGE - 3}" width="1024" height="6" fill="${INK}"/>${hem}
    <g transform="translate(58 78) scale(1.46)">${logo}</g>
    <text x="64" y="252" font-family="Brygada" font-size="33" fill="${PAPER}">${subtitle}</text>
    <g transform="translate(228 392) scale(.62)">${aces}</g>`;
}

const icon = `${cloth(1024, 1024, 16)}<g transform="translate(512 512) scale(2.95)">${aces}</g>`;

// `vw`/`vh`: the drawing's own coordinate space (defaults to the output size).
const page = (w, h, body, vw = w, vh = h) => `<!doctype html><html><head><style>
  @font-face { font-family: Brygada; src: url("${FONT}"); }
  html, body { margin: 0; background: transparent; }
  svg { display: block; }
</style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${vw} ${vh}">${body}</svg></body></html>`;

const shots = [
  // App icon: opaque square (iOS applies its own mask).
  ["assets/icon.png", 1024, 1024, false, icon],
  // Google Play listing icon (512 × 512, the same; Play rounds the corners).
  ["store/icon-512.png", 512, 512, false, icon, 1024, 1024],
  // Google Play feature graphics (1024 × 500), one per store language: no
  // lettering beyond the name and a subtitle.
  ...Object.entries(FEATURE_SUBTITLES).map(([lang, sub]) => [lang === "pl" ? "store/feature-graphic.png" : `store/feature-graphic-${lang}.png`, 1024, 500, false, feature(sub)]),
  // Android's adaptive icon: the aces inside the central safe zone (a circle
  // of 66 %), the cloth behind them.
  ["assets/adaptive-icon.png", 1024, 1024, true, `<g transform="translate(512 512) scale(1.85)">${aces}</g>`],
  ["assets/adaptive-icon-bg.png", 1024, 1024, false, cloth(1024, 1024, 16)],
  // Splash icon (200 dp on the wallpaper's colour; Android 12+ shows a circle
  // of two thirds of it): the aces over the name.
  ["assets/splash-icon.png", 1024, 1024, false, `<rect width="1024" height="1024" fill="${WALL}"/><g transform="translate(512 420) scale(1.6)">${aces}</g><g transform="translate(276 640) scale(1.8)">${logo}</g>`],
];

(async () => {
  fs.mkdirSync(path.join(OUT, "store"), { recursive: true });
  const browser = await chromium.launch();
  const p = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, w, h, transparent, body, vw, vh] of shots) {
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(page(w, h, body, vw, vh));
    await p.evaluate(() => document.fonts.ready);
    if (body.includes("Brygada") && !(await p.evaluate(() => document.fonts.check("30px Brygada")))) throw new Error("the font did not load");
    await p.screenshot({ path: path.join(OUT, name), omitBackground: transparent, clip: { x: 0, y: 0, width: w, height: h } });
  }
  await browser.close();
  console.log(`${shots.length} graphics`);
})();
