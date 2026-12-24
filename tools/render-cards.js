// Renders the playing cards' art with headless Chromium into assets/cards:
//   node tools/render-cards.js   (part of `npm run art`)
//
// A card is put together in the app (src/ui/cards.tsx): the letters are text
// (they differ per language: W/D/K, J/Q/K, В/Д/К), the suits are white shapes
// tinted with the deck's ink. From here come only the drawings: the court
// figures (woodcut, the Kraków folk dress), the aces' eye and leaves, the
// suits, the backs' patterns. Units: a card is 200 × 290 (as in `U` there).
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "../assets/cards");

const INK = "#1E1A18";
const CREAM = "#F7EEDC";
const PAPER = "#FCF6E9";
const RED = "#C2392B";
const OCHRE = "#E0A136";
const GREEN = "#2F6B4C";
const LEAF = "#9DBB6A";
const BLUE = "#28507C";
const SKIN = "#F1CDA2";

/** Pixels per unit: big cards (my hand, "Perskie oczko!") and small ones. */
const BIG = 2.4;
const SMALL = 1.2;

// --- Suits (hearts, diamonds, clubs, spades; 100 × 100 round the middle) ------

const SUITS = [
  "M0 42C-9 28-45 7-45-17C-45-35-32-44-20-44C-9-44-2-37 0-27C2-37 9-44 20-44C32-44 45-35 45-17C45 7 9 28 0 42Z",
  "M0-48Q13-20 36 0Q13 20 0 48Q-13 20-36 0Q-13-20 0-48Z",
  "M0-46A21 21 0 0 1 17-13A21.5 21.5 0 1 1 5 17Q6 34 16 44H-16Q-6 34-5 17A21.5 21.5 0 1 1-17-13A21 21 0 0 1 0-46Z",
  "M0-47C7-30 44-12 44 13C44 28 33 35 22 35C13 35 7 30 4 23Q5 36 15 45H-15Q-5 36-4 23C-7 30-13 35-22 35C-33 35-44 28-44 13C-44-12-7-30 0-47Z",
];

// --- Drawing helpers ----------------------------------------------------------

const OUTLINE = `stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"`;
const shape = (d, fill, more = OUTLINE) => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const dot = (x, y, r, fill, outline = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"${outline ? ` stroke="${INK}" stroke-width="${outline}"` : ""}/>`;
const f1 = (n) => n.toFixed(1);

/** Two almond eyes at height `y`, looking left or right (`dir` −1 / 1). */
const eyes = (x1, x2, y, dir, w = 6.5) =>
  [x1, x2]
    .map(
      (x) =>
        `<path d="M${x - w} ${y}Q${x} ${y - w * 0.95} ${x + w} ${y}Q${x} ${y + w * 0.8} ${x - w} ${y}Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.2"/>` + dot(x + dir * 2, y - 0.3, 3, INK)
    )
    .join("");

/** A five-petal flower. */
function flower(x, y, r, petals, middle = OCHRE) {
  const around = Array.from({ length: 5 }, (_, i) => {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    return dot(f1(x + Math.cos(a) * r * 0.62), f1(y + Math.sin(a) * r * 0.62), r * 0.52, petals, 2);
  });
  return around.join("") + dot(x, y, r * 0.36, middle, 1.8);
}

/** A row of cross-stitches. */
const stitches = (x, y, n, color, step) =>
  Array.from({ length: n }, (_, i) => `<path d="M${f1(x + i * step)} ${y}l${f1(step - 2.5)} ${f1(step - 2.5)}m0-${f1(step - 2.5)}l-${f1(step - 2.5)} ${f1(step - 2.5)}" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`).join("");

// --- The court: the upper half of each figure (the lower one is turned) ----------

/** The king: a crown, a drooping moustache, a fur collar. */
function king(s) {
  const dir = s % 2 ? -1 : 1;
  const robe = [GREEN, RED, OCHRE, RED][s];
  const beard = ["#8A4B24", INK, "#CFC6B6", "#B0672C"][s];
  const trim = [OCHRE, CREAM, RED, OCHRE][s];
  const grey = s === 2;
  return [
    shape("M42 146V122Q56 108 80 105H120Q144 108 158 122V146Z", robe),
    // fur
    shape("M66 112Q78 100 86 100L100 122L114 100Q122 100 134 112L120 146H80Z", CREAM),
    ...[[80, 113], [88, 124], [84, 136], [120, 113], [112, 124], [116, 136], [100, 134]].map(([x, y]) => line(`M${x} ${y}l-2 7M${x} ${y}l2 7`, INK, 2.2)),
    ...[118, 130, 142].map((y) => line(`M46 ${y + 4}h14M140 ${y + 4}h14`, trim, 4)),
    // hair, face, beard
    shape("M74 58Q66 80 74 98L84 92V58ZM126 58Q134 80 126 98L116 92V58Z", beard),
    shape("M79 56V80Q80 104 100 108Q120 104 121 80V56Z", SKIN),
    shape("M78 80Q74 116 100 128Q126 116 122 80Q118 90 112 89H88Q82 90 78 80Z", beard),
    `<g opacity=".8">${line("M88 104l3 10M100 108v13M112 104l-3 10", grey ? "#8E8574" : CREAM, 2.2)}</g>`,
    line("M94 97Q100 101 106 97", RED, 4),
    shape("M100 86Q91 81 78 88Q69 93 62 86Q63 101 81 98Q94 96 100 91Q106 96 119 98Q137 101 138 86Q131 93 122 88Q109 81 100 86Z", beard),
    shape(`M100 68Q${100 + dir * 8} 80 ${100 + dir * 6} 84Q100 87 ${100 - dir * 4} 84`, SKIN),
    eyes(90, 110, 71, dir),
    line("M82 63Q90 57 97 63M103 63Q110 57 118 63", grey ? "#8E8574" : beard, 4.5),
    // crown
    shape("M73 57L66 30L82 42L100 22L118 42L134 30L127 57Q100 50 73 57Z", s === 1 ? CREAM : OCHRE),
    shape("M72 56Q100 48 128 56V63Q100 55 72 63Z", s === 1 ? RED : CREAM),
    ...[[66, 29], [100, 21], [134, 29]].map(([x, y]) => dot(x, y, 4.5, RED, 2.6)),
    ...[84, 100, 116].map((x) => dot(x, x === 100 ? 42 : 47, 3, INK)),
  ].join("");
}

/** The queen: a flower wreath, two braids, strings of beads. */
function queen(s) {
  const dir = s % 2 ? 1 : -1;
  const hair = ["#B0672C", INK, "#D9A441", "#7A3D1C"][s];
  const bodice = [BLUE, RED, INK, RED][s];
  const petals = s === 0 ? [CREAM, OCHRE] : s === 1 ? [CREAM, RED] : [RED, CREAM];
  const heart = s === 1 ? OCHRE : INK;
  const braid = (side) =>
    Array.from({ length: 5 }, (_, i) => {
      const x = 100 + side * (33 + i * 1.6);
      const y = 93 + i * 10;
      return `<ellipse cx="${x}" cy="${y}" rx="7.5" ry="6.5" fill="${hair}" stroke="${INK}" stroke-width="2.6" transform="rotate(${side * (i % 2 ? 24 : -24)} ${x} ${y})"/>`;
    }).join("");
  const beads = [[17, 108, 5, 7], [23, 113, 8, 9], [29, 118, 12, 11]].flatMap(([w, y, sag, n]) =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / (n - 1)) * 2 - 1;
      return dot(f1(100 + t * w), f1(y + sag * (1 - t * t)), 3.3, s === 0 ? OCHRE : RED, 1.5);
    })
  );
  return [
    shape("M42 146V124Q54 108 82 107H118Q146 108 158 124V146Z", CREAM),
    line("M52 126q6 6 0 14M62 120q6 6 2 16M148 126q-6 6 0 14M138 120q-6 6-2 16", RED, 3),
    shape("M76 146Q72 126 82 112L100 140L118 112Q128 126 124 146Z", bodice),
    shape("M91 96V110Q100 118 109 110V96Z", SKIN),
    shape("M74 66Q72 40 100 40Q128 40 126 66Q130 84 124 94H76Q70 84 74 66Z", hair),
    shape("M80 68Q80 98 100 103Q120 98 120 68Q112 56 100 55Q88 56 80 68Z", SKIN),
    shape("M100 54Q86 54 79 72Q76 62 82 54ZM100 54Q114 54 121 72Q124 62 118 54Z", hair),
    `<g opacity=".55">${dot(87, 87, 5, RED)}${dot(113, 87, 5, RED)}</g>`,
    eyes(90, 110, 77, dir, 6),
    line("M83 70Q90 65 96 69M104 69Q110 65 117 70", INK, 2.8),
    line(`M${100 + dir} 78Q${100 + dir * 5} 86 ${100 + dir * 2} 87`, INK, 2.4),
    shape("M93 94Q97 90 100 92Q103 90 107 94Q100 99 93 94Z", RED, `stroke="${INK}" stroke-width="1.6"`),
    ...beads,
    braid(-1),
    braid(1),
    // wreath
    line("M70 58Q82 34 100 34Q118 34 130 58", s === 2 ? LEAF : GREEN, 9),
    flower(72, 56, 10, petals[0]),
    flower(128, 56, 10, petals[0]),
    flower(83, 41, 11, petals[1], heart),
    flower(117, 41, 11, petals[1], heart),
    flower(100, 34, 12, petals[0]),
  ].join("");
}

/** The jack: a four-cornered hat with peacock feathers (each with its "eye"). */
function jack(s) {
  const dir = s % 2 ? -1 : 1;
  const hat = [BLUE, RED, RED, OCHRE][s];
  const coat = [CREAM, BLUE, CREAM, RED][s];
  const hair = ["#7A3D1C", "#4A2A18", "#B0672C", INK][s];
  const trim = s === 3 ? OCHRE : RED;
  const feather = (angle, length) => {
    const a = (angle * Math.PI) / 180;
    const x0 = 100 - dir * 22;
    const x = x0 - dir * Math.sin(a) * length;
    const y = 50 - Math.cos(a) * length;
    return (
      line(`M${x0} 50Q${x0 - dir * 2} ${f1(y + 10)} ${f1(x)} ${f1(y)}`, INK, 3) +
      `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7.5" ry="10" fill="${s === 2 ? LEAF : GREEN}" stroke="${INK}" stroke-width="2.4" transform="rotate(${-dir * angle} ${f1(x)} ${f1(y)})"/>` +
      dot(f1(x), f1(y), 4.2, OCHRE) +
      dot(f1(x), f1(y), 2.2, INK)
    );
  };
  return [
    shape("M42 146V124Q56 109 82 107H118Q144 109 158 124V146Z", coat),
    shape("M84 106L100 146L116 106Q100 116 84 106Z", PAPER),
    line("M66 113L86 146M134 113L114 146", trim, 5.5),
    ...[120, 131].map((y) => line(`M50 ${y + 6}h13M137 ${y + 6}h13`, trim, 4)),
    shape("M91 94V108Q100 118 109 108V94Z", SKIN),
    shape("M76 58Q70 80 75 98Q82 100 86 94V58ZM124 58Q130 80 125 98Q118 100 114 94V58Z", hair),
    shape("M80 58V80Q82 98 100 104Q118 98 120 80V58Z", SKIN),
    eyes(90, 110, 74, dir),
    line("M83 65L96 67M104 67L117 65", hair, 4),
    line(`M${100 + dir} 74L${100 + dir * 6} 86H${100 - dir}`, INK, 2.6),
    line(`M93 93Q${100 + dir * 3} 98 108 91`, INK, 2.8),
    // ribbon
    shape("M100 112L86 106V120ZM100 112L114 106V120Z", RED),
    dot(100, 112, 3.5, RED, 2),
    feather(70, 28),
    feather(38, 30),
    feather(6, 23),
    shape("M72 52L63 33Q82 38 100 31Q118 38 137 33L128 52Z", hat),
    shape("M70 50Q100 43 130 50V62Q100 55 70 62Z", s === 2 ? INK : CREAM),
    line("M80 55l-2 5M90 53l-2 5M110 53l2 5M120 55l2 5M100 52v5", s === 2 ? CREAM : INK, 2.2),
  ].join("");
}

const FIGURES = { jack, queen, king };
const PANEL = [RED, OCHRE, GREEN, BLUE];
const SASH = [OCHRE, BLUE, RED, OCHRE];

/** A court card's panel: the figure twice, a stitched sash between. */
function figure(who, s) {
  const half = `<g clip-path="url(#half)">${FIGURES[who](s)}</g>`;
  return `<defs>
    <clipPath id="half"><rect x="48" y="14" width="104" height="131"/></clipPath>
    <clipPath id="panel"><rect x="48" y="14" width="104" height="262" rx="7"/></clipPath>
  </defs>
  <g clip-path="url(#panel)">
    <rect x="48" y="14" width="104" height="262" fill="${PANEL[s]}"/>
    ${half}<g transform="rotate(180 100 145)">${half}</g>
    <rect x="48" y="137" width="104" height="16" fill="${SASH[s]}" stroke="${INK}" stroke-width="3"/>
    ${stitches(51, 142.7, 14, s === 1 ? CREAM : INK, 7.2)}
  </g>
  <rect x="48" y="14" width="104" height="262" rx="7" fill="none" stroke="${INK}" stroke-width="3"/>`;
}

// --- Aces: the suit with an eye ("oczko"); two of them wink -----------------------

/** The leaves at both ends: `tint` — the parts in the suit's colour (white). */
function leaves(tint) {
  const c = tint ? "#FFFFFF" : null;
  const sprig = (side) =>
    `<g transform="translate(100 0) scale(${side} 1)">` +
    (tint ? line("M0 262Q26 258 40 236", c, 3.5) : "") +
    [[14, 259, 70, false], [26, 250, 40, true], [36, 239, 10, false]]
      .map(([x, y, a, mid]) => {
        const big = mid ? OCHRE : c;
        const small = mid ? c : GREEN;
        const put = (fill, d, turn) => (fill && (tint ? fill === c : fill !== c) ? `<path d="${d}" fill="${fill}" transform="translate(${x} ${y}) rotate(${turn})"/>` : "");
        return put(big, "M0 0Q9-9 0-22Q-9-9 0 0Z", a) + put(small, "M0 0Q7-7 0-17Q-7-7 0 0Z", a + 95);
      })
      .join("") +
    "</g>";
  const end = sprig(1) + sprig(-1) + (tint ? "" : dot(100, 262, 5, OCHRE));
  return `${end}<g transform="rotate(180 100 145)">${end}</g>`;
}

/** Round the eye's middle (0, 0). */
const EYE = {
  open: (iris) =>
    `<path d="M-31 0Q0-29 31 0Q0 27-31 0Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` + dot(0, -1, 12, iris) + dot(0, -1, 6, INK) + dot(4, -5, 2.6, PAPER),
  shut: () =>
    ["#1E1A18", PAPER]
      .map((c, i) => `<path d="M-28 0Q0 21 28 0" stroke="${c}" stroke-width="${i ? 6 : 9}" fill="none" stroke-linecap="round"/><path d="M-20 9l-6 9M-7 13l-3 11M7 13l3 11M20 9l6 9" stroke="${c}" stroke-width="${i ? 4.5 : 7}" stroke-linecap="round"/>`)
      .join(""),
};

// --- Backs: a pattern over the back's colour (transparent) -------------------------

const BACKS = {
  eyes: [36, 30, `<path d="M4 15Q18 2 32 15Q18 28 4 15Z" fill="${CREAM}"/><circle cx="18" cy="15" r="4.6" fill="${INK}"/><path d="M0 0l2.5 2.5M36 0l-2.5 2.5M0 30l2.5-2.5M36 30l-2.5-2.5" stroke="${OCHRE}" stroke-width="3" stroke-linecap="round"/>`],
  // An eight-pointed star in cross-stitch.
  stars: [36, 40, (() => {
    const rows = ["...x.x...", "...xxx...", ".x.xxx.x.", "xxx.o.xxx", ".xxoooxx.", "xxx.o.xxx", ".x.xxx.x.", "...xxx...", "...x.x..."];
    return rows.map((r, y) => [...r].map((ch, x) => (ch === "." ? "" : `<path d="M${f1(1.8 + x * 3.6)} ${f1(3.8 + y * 3.6)}l2.4 2.4m0-2.4l-2.4 2.4" stroke="${ch === "o" ? OCHRE : CREAM}" stroke-width="1.5" stroke-linecap="round"/>`)).join("")).join("");
  })()],
  // A checked tablecloth.
  check: [24, 24, `<path d="M12 0h12v12h-12zM0 12h12v12h-12z" fill="${CREAM}" opacity=".5"/><path d="M0 0h12v12h-12z" fill="${PAPER}"/><path d="M4 6h4M6 4v4" stroke="${RED}" stroke-width="2.2" stroke-linecap="round"/>`],
};

/** The inside of a back (units 11..189 × 11..279). `zoom`: a coarser pattern
 *  for the rivals' tiny cards. */
function back(kind, zoom) {
  const [w, h, tile] = BACKS[kind];
  const [x, y, W, H] = [25, 25, 150, 240];
  return `<defs><pattern id="p" width="${w}" height="${h}" patternUnits="userSpaceOnUse" patternTransform="translate(${x + (W % (w * zoom)) / 2} ${y + (H % (h * zoom)) / 2}) scale(${zoom})">${tile}</pattern></defs>
  <rect x="${x}" y="${y}" width="${W}" height="${H}" fill="url(#p)"/>
  <rect x="20" y="20" width="160" height="250" rx="4" fill="none" stroke="${CREAM}" stroke-width="${zoom > 1 ? 6 : 2.5}"/>`;
}

// --- Files -------------------------------------------------------------------------

/** [name, view box x, y, w, h, body, pixels per unit] */
const shots = [];
SUITS.forEach((d, s) => {
  shots.push([`suit-${s}`, -50, -50, 100, 100, `<path d="${d}" fill="#FFFFFF"/>`, 3]);
  shots.push([`suit-${s}-sm`, -50, -50, 100, 100, `<path d="${d}" fill="#FFFFFF"/>`, 0.64]);
});
for (const [suffix, k] of [["", BIG], ["-sm", SMALL]]) {
  for (const who of Object.keys(FIGURES)) for (let s = 0; s < 4; s++) shots.push([`${who}-${s}${suffix}`, 46, 12, 108, 266, figure(who, s), k]);
  shots.push([`ace-leaves${suffix}`, 0, 0, 200, 290, leaves(false), k], [`ace-leaves-tint${suffix}`, 0, 0, 200, 290, leaves(true), k]);
  shots.push([`eye-blue${suffix}`, -36, -30, 72, 60, EYE.open(BLUE), k * 1.2], [`eye-green${suffix}`, -36, -30, 72, 60, EYE.open(GREEN), k * 1.2], [`eye-shut${suffix}`, -36, -30, 72, 60, EYE.shut(), k * 1.2]);
}
for (const kind of Object.keys(BACKS)) shots.push([`back-${kind}`, 11, 11, 178, 268, back(kind, 1), SMALL], [`back-${kind}-sm`, 11, 11, 178, 268, back(kind, kind === "eyes" ? 2 : 1.9), 0.5]);

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (const [name, x, y, w, h, body, k] of shots) {
    const width = Math.round(w * k);
    const height = Math.round(h * k);
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style><svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), omitBackground: true });
  }
  await browser.close();
  const kb = shots.reduce((sum, [name]) => sum + fs.statSync(path.join(OUT, `${name}.png`)).size, 0) / 1024;
  console.log(`assets/cards: ${shots.length} files, ${Math.round(kb)} kB`);
})();
