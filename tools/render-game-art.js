// Renders the room's art with headless Chromium into assets/game:
//   node tools/render-game-art.js   (part of `npm run art`)
//
// The wallpaper, the table's boards, the tablecloths with their embroidered
// hems, the squared paper of the score notebook, pen marks, the things on the
// lobby's table and line icons.
// Textures are tiles (src/ui/Tiled.tsx lays them side by side): every pattern
// repeats within its tile. Units: dp.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "../assets/game");

const INK = "#1E1A18";
const CREAM = "#F7EEDC";
const PAPER = "#FCF6E9";
const RED = "#C2392B";
const OCHRE = "#E0A136";
const GREEN = "#2F6B4C";
const LEAF = "#9DBB6A";

/** A repeatable random number in [0, 1). */
const rnd = (i) => {
  const x = Math.sin(i * 91.7 + 13) * 43758.5;
  return x - Math.floor(x);
};
const f1 = (x) => Math.round(x * 10) / 10;

/** `body` repeated every w × h over a W × H tile. */
const repeat = (w, h, W, H, body) => `<defs><pattern id="p" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern></defs><rect width="${W}" height="${H}" fill="url(#p)"/>`;

// --- The room --------------------------------------------------------------------

const TULIP = "M12 6q6 7 0 14q-6-7 0-14zM12 21q-9 1-9-8q8 1 9 8zM12 21q9 1 9-8q-8 1-9 8zM11 20h2v8h-2z";
const wall = `<rect width="336" height="336" fill="#6E2F2A"/>` + repeat(48, 56, 336, 336, `<g fill="#833E36"><path d="${TULIP}"/><path transform="translate(24 28)" d="${TULIP}"/></g>`);

/** The lamp over the table. */
const lamp = `<defs><radialGradient id="g" cx=".5" cy=".6" r=".5" gradientTransform="translate(.5 .6) scale(1.34 1.6) translate(-.5 -.6)"><stop offset="0" stop-color="#FFD99A" stop-opacity=".3"/><stop offset=".72" stop-color="#FFD99A" stop-opacity="0"/></radialGradient></defs><rect width="200" height="120" fill="url(#g)"/>`;

/** Boards: long grain and a few knots, cut with a thick line. */
function wood(w, h, plank) {
  let grain = "";
  for (let i = 0; i < h / 8; i++) {
    const y = 4 + i * 8;
    const a = rnd(i) * w * 0.7;
    const b = a + 60 + rnd(i + 50) * w * 0.6;
    grain += `<path d="M${f1(a)} ${y}q${f1((b - a) / 4)} ${f1(rnd(i + 9) * 6 - 3)} ${f1((b - a) / 2)} 0t${f1((b - a) / 2)} 0"/>`;
  }
  for (let i = 0; i < 3; i++) {
    const [x, y] = [f1(40 + rnd(i + 77) * (w - 80)), f1(16 + rnd(i + 33) * (h - 32))];
    grain += `<ellipse cx="${x}" cy="${y}" rx="11" ry="4"/><ellipse cx="${x}" cy="${y}" rx="19" ry="8"/>`;
  }
  let seams = "";
  for (let y = plank; y < h; y += plank) seams += `<path d="M0 ${y}H${w}" stroke="${INK}" stroke-width="2.5" opacity=".7"/>`;
  return `<rect width="${w}" height="${h}" fill="#8C5A34"/><g fill="none" stroke="#6B4022" stroke-width="2" stroke-linecap="round">${grain}</g>${seams}`;
}

// --- Tablecloths -----------------------------------------------------------------
// One free, four of Oczko Pro (src/premium/looks.ts). Light text lies on them,
// so every ground stays dark and every pattern quiet.

const T = 240;
const weave = (light = 0.035, dark = 0.09) =>
  repeat(3, 3, T, T, `<path d="M0 2.5H3" stroke="#000" stroke-width="1" opacity="${dark}"/><path d="M2.5 0V3" stroke="#fff" stroke-width="1" opacity="${light}"/>`).replaceAll('"p"', '"w"').replace("url(#p)", "url(#w)");
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;

const CLOTHS = {
  weave: `<rect width="${T}" height="${T}" fill="#24503F"/>${weave()}`,
  // A checked kitchen cloth, burgundy on burgundy.
  check: `<rect width="${T}" height="${T}" fill="#6B202B"/>${repeat(40, 40, T, T, `<path d="M0 0H20V40H0ZM0 0H40V20H0Z" fill="${CREAM}" opacity=".07"/><path d="M0 0H20V20H0Z" fill="${CREAM}" opacity=".05"/>`)}${weave()}`,
  dots: `<rect width="${T}" height="${T}" fill="#20385C"/>${repeat(24, 24, T, T, `<g opacity=".3">${dot(6, 6, 2.2, CREAM)}${dot(18, 18, 2.2, CREAM)}</g>`)}${weave(0.03, 0.08)}`,
  // Undyed linen: threads thicker here and there.
  linen: `<rect width="${T}" height="${T}" fill="#755838"/>${Array.from({ length: 70 }, (_, i) => {
    const at = Math.floor(rnd(i + 200) * 80) * 3 + 1.5;
    const o = f1(0.05 + rnd(i + 300) * 0.1);
    return i % 2 ? `<path d="M0 ${at}H${T}" stroke="${i % 3 ? CREAM : INK}" stroke-width="1.6" opacity="${o}"/>` : `<path d="M${at} 0V${T}" stroke="${i % 3 ? CREAM : INK}" stroke-width="1.6" opacity="${o}"/>`;
  }).join("")}${weave(0.06, 0.12)}`,
  // Black with a sprig here and there; the flowers are on the hem.
  flowers: `<rect width="${T}" height="${T}" fill="#282220"/>${repeat(80, 80, T, T, `<g fill="${CREAM}" opacity=".09"><path d="M20 12q6 7 0 14q-6-7 0-14zM20 28q-8 0-8-8q7 1 8 8zM20 28q8 0 8-8q-7 1-8 8z"/><path transform="translate(40 40)" d="M20 12q6 7 0 14q-6-7 0-14zM20 28q-8 0-8-8q7 1 8 8zM20 28q8 0 8-8q-7 1-8 8z"/></g>`)}${weave(0.04, 0.12)}`,
};

/** Cross-stitch from a picture in letters (3.6 dp a stitch, 20 × 11 stitches). */
const Z = 3.6;
const STITCH = { c: CREAM, r: "#E8604C", R: RED, o: OCHRE, k: INK };
const stitches = (rows) =>
  rows
    .map((row, y) => [...row].map((ch, x) => (STITCH[ch] ? `<path d="M${f1(x * Z + 0.6)} ${f1(y * Z + 0.6)}l2.4 2.4m0-2.4l-2.4 2.4" stroke="${STITCH[ch]}"/>` : "")).join(""))
    .join("");
const stitched = (rows) => `<g stroke-width="1.3" stroke-linecap="round" fill="none">${stitches(rows)}</g>`;

function flower(x, y, r, petals, middle) {
  const petal = (i) => {
    const a = ((i * 60 - 90) * Math.PI) / 180;
    return `<circle cx="${f1(x + Math.cos(a) * r * 0.62)}" cy="${f1(y + Math.sin(a) * r * 0.62)}" r="${f1(r * 0.42)}" fill="${petals}"/>`;
  };
  return Array.from({ length: 6 }, (_, i) => petal(i)).join("") + dot(x, y, f1(r * 0.4), middle);
}
const leaf = (x, y, a, c, l = 11) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M0 0Q${l * 0.45}-${l * 0.5} 0-${l}Q-${l * 0.45}-${l * 0.5} 0 0Z" fill="${c}"/>`;

const HEM_W = 72;
const HEM_H = 40;
const HEMS = {
  weave: stitched([
    "c.c.c.c.c.c.c.c.c.c.",
    "........r...........",
    ".......r.r..........",
    "......r.c.r.........",
    ".....r.c.c.r......o.",
    "....r.c.o.c.r....ooo",
    ".....r.c.c.r......o.",
    "......r.c.r.........",
    ".......r.r..........",
    "........r...........",
    "c.c.c.c.c.c.c.c.c.c.",
  ]),
  // Hearts.
  check: stitched([
    "cc.cc.cc.cc.cc.cc.c.",
    "....................",
    "...cc.cc......o.....",
    "..ccccccc....o.o....",
    "..ccccccc...o.c.o...",
    "...ccccc...o.ccc.o..",
    "....ccc.....o.c.o...",
    ".....c.......o.o....",
    "..............o.....",
    "....................",
    "cc.cc.cc.cc.cc.cc.c.",
  ]),
  // Lace: scallops with holes, sewn to the edge.
  dots: `<path d="M0 0H72V10Q72 30 54 30Q36 30 36 10Q36 30 18 30Q0 30 0 10Z" fill="${CREAM}"/><g fill="#20385C">${[18, 54].map((x) => dot(x, 19, 3.6, "#20385C") + [[-9, 13], [9, 13], [-6.5, 23], [6.5, 23]].map(([dx, y]) => dot(x + dx, y, 1.9, "#20385C")).join("")).join("")}${[0, 9, 18, 27, 36, 45, 54, 63, 72].map((x) => dot(x, 5, 1.5, "#20385C")).join("")}</g><g fill="${CREAM}">${[2, 11, 18, 25, 34, 38, 47, 54, 61, 70].map((x) => dot(x, Math.abs(((x + 18) % 36) - 18) > 12 ? 31 : 34, 1.7, CREAM)).join("")}</g>`,
  // Tulips on a stem.
  linen: stitched([
    "rrrrrrrrrrrrrrrrrrrr",
    "....................",
    "...r.r.r......r.....",
    "...rrrrr.....r.r....",
    "...rrrrr....r.c.r...",
    "....rrr....r.ccc.r..",
    ".....c......r.c.r...",
    "...c.c.c.....r.r....",
    "....ccc.......r.....",
    "....................",
    "rrrrrrrrrrrrrrrrrrrr",
  ]),
  flowers:
    `<path d="M0 20Q18 6 36 20T72 20" fill="none" stroke="${GREEN}" stroke-width="2.6"/>` +
    [[10, 15, 200, LEAF], [26, 16, -10, GREEN], [46, 25, 170, LEAF], [62, 25, 20, GREEN], [27, 17, 190, LEAF], [45, 23, 10, GREEN]].map((l) => leaf(...l)).join("") +
    flower(18, 13, 10, RED, OCHRE) + flower(54, 27, 10, OCHRE, RED) + flower(36, 20, 7, "#4F86C6", CREAM) + flower(0, 20, 7, "#E88FA0", OCHRE) + flower(72, 20, 7, "#E88FA0", OCHRE) +
    [[36, 6], [72, 34], [0, 34], [20, 33], [52, 6]].map(([x, y]) => dot(x, y, 1.8, CREAM)).join(""),
};
const HEM_REPEATS = 6;
const hem = (body) => Array.from({ length: HEM_REPEATS }, (_, i) => `<g transform="translate(${i * HEM_W} 0)">${body}</g>`).join("");

// --- The notebook ----------------------------------------------------------------

const paper = `<rect width="336" height="336" fill="#FBFAF2"/>${repeat(14, 14, 336, 336, `<path d="M14 0H0V14" fill="none" stroke="#9DB6DA" stroke-width="1" opacity=".5"/>`)}`;

/** Pen strokes for scores: one to four, and five crossed out (white, tinted). */
function tally(n) {
  let d = "";
  for (let i = 1; i <= Math.min(n, 4); i++) {
    const x = 2 + (i - 1) * 5.5;
    const j = ((i * 37) % 5) / 2 - 1;
    d += `M${f1(x + 1 + j * 0.6)} ${f1(3 + j)}L${f1(x - j * 0.5)} ${f1(18 + j)}`;
  }
  if (n === 5) d += "M1 16L25 5";
  return `<path d="${d}" stroke="#fff" stroke-width="2.1" stroke-linecap="round" fill="none"/>`;
}
const TALLY_W = [0, 7, 12, 18, 23, 27];

const ring = `<path d="M18 8C50-2 96 2 96 20C96 38 40 42 14 33C-6 26 2 8 34 5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>`;

// --- The lobby's table: the name, an empty chair, a phone, a slate ---------------------

const FONT = path.join(__dirname, "../node_modules/@expo-google-fonts/brygada-1918/700Bold/Brygada1918_700Bold.ttf");
const face = () => `<style>@font-face{font-family:Brygada;src:url(data:font/ttf;base64,${fs.readFileSync(FONT).toString("base64")})}</style>`;

/** "Oczko": the first O is an eye, the last one winks. */
const logo =
  `<text x="70" y="67" font-family="Brygada" font-size="78" letter-spacing="-1" fill="${PAPER}">czk</text>` +
  `<circle cx="37" cy="41" r="33" fill="${PAPER}"/><path d="M12 42Q37 14 62 42Q37 68 12 42Z" fill="${INK}"/><circle cx="37" cy="41" r="11.5" fill="${OCHRE}"/><circle cx="37" cy="41" r="5" fill="${INK}"/>` +
  `<circle cx="225" cy="49" r="25" fill="${PAPER}"/><path d="M210 47Q225 61 240 47M214 53l-3 5M225 56v6M236 53l3 5" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/>`;

const O = `stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const chair = `<path d="M26 130V34Q26 14 60 14Q94 14 94 34V130H80V104H40V130Z" fill="#8C5A34" ${O}/><path d="M40 40H80V52H40ZM40 64H80V76H40Z" fill="#5E2A26" ${O}/><circle cx="60" cy="58" r="23" fill="${OCHRE}" ${O}/><path d="M60 46V70M48 58H72" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`;
const phone = `<g transform="rotate(-14 45 35)"><rect x="24" y="4" width="36" height="62" rx="6" fill="${INK}"/><rect x="28" y="10" width="28" height="48" rx="2" fill="${GREEN}"/><rect x="33" y="20" width="12" height="17" rx="2" fill="${PAPER}" transform="rotate(-10 39 28)"/><rect x="41" y="22" width="12" height="17" rx="2" fill="${PAPER}" stroke="${INK}" transform="rotate(9 47 30)"/></g><path d="M66 22q8 12 2 24M74 16q12 18 3 36" stroke="${PAPER}" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
const slate = `<g transform="rotate(7 45 35)"><rect x="8" y="8" width="74" height="52" rx="4" fill="#8C5A34" stroke="${INK}" stroke-width="2.5"/><rect x="14" y="14" width="62" height="40" fill="#26302C"/><text x="45" y="42" text-anchor="middle" font-family="Brygada" font-size="24" fill="${PAPER}">16+?</text></g>`;

// --- Icons -----------------------------------------------------------------------

// Line icons, white: tinted in the app (tintColor).
const icon = (body, sw = 2.4) => `<g fill="none" stroke="#FFFFFF" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${body}</g>`;
const ICONS = {
  menu: icon(`<path d="M4 7h16M4 12h16M4 17h16"/>`, 2.8),
  gear: icon(`<path d="M4 7h9.5M18.5 7H20M4 17h1.5M10.5 17H20"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>`),
  history: icon(`<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4h4"/><path d="M12 7v5l3 2"/>`),
  chevron: icon(`<path d="M9 5l7 7-7 7"/>`, 2.8),
  back: icon(`<path d="M15 5l-7 7 7 7"/>`, 2.8),
};

// --- Files -----------------------------------------------------------------------

/** [name, width, height, body, pixels per dp] */
const shots = [
  ["wall.webp", 336, 336, wall, 2],
  ["lamp.webp", 200, 120, lamp, 1],
  ["wood.webp", 450, 180, wood(450, 180, 60), 2],
  ["paper.webp", 336, 336, paper, 2],
  ...Object.entries(CLOTHS).map(([k, b]) => [`cloth-${k}.webp`, T, T, b, 2]),
  ...Object.entries(HEMS).map(([k, b]) => [`hem-${k}.webp`, HEM_W * HEM_REPEATS, HEM_H, hem(b), 2.5]),
  ...[1, 2, 3, 4, 5].map((n) => [`tally-${n}.png`, TALLY_W[n], 21, tally(n), 4]),
  ["ring.png", 100, 40, ring, 3],
  ["logo.webp", 262, 84, face() + logo, 3],
  ["chair.webp", 120, 136, chair, 2.4],
  ["phone.webp", 90, 70, phone, 3],
  ["slate.webp", 90, 70, face() + slate, 3],
  ...Object.entries(ICONS).map(([k, b]) => [`icon-${k}.png`, 24, 24, b, 4]),
];

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let bytes = 0;
  for (const [name, w, h, body, k] of shots) {
    const [width, height] = [Math.round(w * k), Math.round(h * k)];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
    const type = name.endsWith(".webp") ? "image/webp" : "image/png";
    const url = await page.evaluate(
      async ([svg, width, height, type]) => {
        const img = new Image();
        img.src = "data:image/svg+xml," + encodeURIComponent(svg);
        await img.decode();
        const c = Object.assign(document.createElement("canvas"), { width, height });
        c.getContext("2d").drawImage(img, 0, 0);
        return c.toDataURL(type, 0.86);
      },
      [svg, width, height, type]
    );
    if (!url.startsWith(`data:${type}`)) throw new Error(`this browser does not write ${type}`);
    const file = path.join(OUT, name);
    fs.writeFileSync(file, url.split(",")[1], "base64");
    bytes += fs.statSync(file).size;
  }
  await browser.close();
  console.log(`assets/game: ${shots.length} files, ${Math.round(bytes / 1024)} kB`);
})();
