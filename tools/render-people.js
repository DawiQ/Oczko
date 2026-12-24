// Renders the characters' art with headless Chromium into assets/people:
//   node tools/render-people.js   (part of `npm run art`)
//
// Eight characters (src/ai/personas.ts), each with a head and a silhouette of
// its own and five faces: calm, think, win (a point, perskie oczko), bust
// (fura), wow (someone else's perskie oczko). Cut-outs with a paper edge, like
// stickers. "You" is an eye, open or shut. WebP: a fifth of PNG's size here.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const OUT = path.join(__dirname, "../assets/people");

const INK = "#1E1A18";
const CREAM = "#F7EEDC";
const PAPER = "#FCF6E9";
const RED = "#C2392B";
const OCHRE = "#E0A136";
const GREEN = "#2F6B4C";
const BLUE = "#28507C";

const FACES = ["calm", "think", "win", "bust", "wow"];
/** Pixels per unit (a character is 172 × 176): at the table, in lists. */
const BIG = 1.8;
const SMALL = 0.75;

// --- Drawing helpers ----------------------------------------------------------

const L2 = `stroke="${INK}" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"`;
const Q = (d, fill, more = L2) => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, w = 3.4, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** A flower of the headscarf. */
function flower(x, y, r, petals, middle) {
  const petal = (i) => {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    return `<circle cx="${(x + Math.cos(a) * r * 0.62).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.62).toFixed(1)}" r="${r * 0.52}" fill="${petals}" stroke="${INK}" stroke-width="2"/>`;
  };
  return [0, 1, 2, 3, 4].map(petal).join("") + `<circle cx="${x}" cy="${y}" r="${r * 0.36}" fill="${middle}" stroke="${INK}" stroke-width="1.8"/>`;
}
/** The eyes. `e`: calm | think | win | bust | wow; `o.lid`: heavy eyelids. */
function look(e, x1, x2, y, r = 7, o = {}) {
  const lid = o.lid ?? 0;
  if (e === "win") return [x1, x2].map((x) => line(`M${x - r} ${y + 2}Q${x} ${y - r * 1.1} ${x + r} ${y + 2}`, 4)).join("");
  if (e === "bust") return line(`M${x1 - r} ${y - r * 0.7}L${x1 + r * 0.7} ${y}L${x1 - r} ${y + r * 0.7}M${x2 + r} ${y - r * 0.7}L${x2 - r * 0.7} ${y}L${x2 + r} ${y + r * 0.7}`, 3.8);
  const R = e === "wow" ? r * 1.4 : r, [dx, dy] = e === "think" ? [r * 0.35, -r * 0.4] : e === "wow" ? [0, 0] : [0, 0.5];
  return [x1, x2].map((x) => `<ellipse cx="${x}" cy="${y}" rx="${R}" ry="${e === "wow" ? R : R * 0.86}" fill="${PAPER}" stroke="${INK}" stroke-width="2.6"/><circle cx="${x + dx}" cy="${y + dy}" r="${e === "wow" ? r * 0.38 : r * 0.55}" fill="${INK}"/>` + (lid && e === "calm" ? `<path d="M${x - R} ${y}A${R} ${R * 0.86} 0 0 1 ${x + R} ${y}Z" fill="${o.skin}" stroke="${INK}" stroke-width="2.6"/>` : "")).join("");
}
function brow(e, x1, x2, y, w, c, t = 5) {
  const [a, b, lift] = { calm: [0, 0, 0], think: [-5, 3, -2], win: [-1, -1, -4], bust: [-6, -6, -1], wow: [0, 0, -9] }[e];
  // a raises the left one, b lowers the right one; bust: the inner ends go up
  if (e === "bust") return line(`M${x1 - w} ${y + 2}L${x1 + w} ${y - 6}M${x2 - w} ${y - 6}L${x2 + w} ${y + 2}`, t, c);
  return line(`M${x1 - w} ${y + 2 + a + lift}Q${x1} ${y - 4 + a + lift} ${x1 + w} ${y + 1 + a + lift}M${x2 - w} ${y + 1 + b + lift}Q${x2} ${y - 4 + b + lift} ${x2 + w} ${y + 2 + b + lift}`, t, c);
}
function mouth(e, x, y, w, o = {}) {
  if (e === "win") return Q(`M${x - w} ${y - 3}Q${x} ${y + 1} ${x + w} ${y - 3}Q${x + w * 0.7} ${y + w * 1.05} ${x} ${y + w * 1.05}Q${x - w * 0.7} ${y + w * 1.05} ${x - w} ${y - 3}Z`, "#7A1F1A", L2) + `<path d="M${x - w * 0.8} ${y - 1}Q${x} ${y + 2.5} ${x + w * 0.8} ${y - 1}L${x + w * 0.7} ${y + 4}H${x - w * 0.7}Z" fill="${PAPER}"/>` + (o.gap ? `<path d="M${x} ${y}v5" stroke="${INK}" stroke-width="3.5"/>` : "");
  if (e === "bust") return line(`M${x - w} ${y + 2}q${w / 4}-7 ${w / 2} 0t${w / 2} 0t${w / 2} 0t${w / 2} 0`, 3.8);
  if (e === "wow") return `<ellipse cx="${x}" cy="${y + 2}" rx="${w * 0.45}" ry="${w * 0.62}" fill="#7A1F1A" ${L2}/>`;
  if (e === "think") return line(`M${x - w * 0.5} ${y + 2}L${x + w * 0.6} ${y - 2}`, 3.8);
  return line(o.smirk ? `M${x - w * 0.8} ${y + 2}Q${x + w * 0.2} ${y + 5} ${x + w} ${y - 5}` : o.flat ? `M${x - w * 0.8} ${y}H${x + w * 0.8}` : `M${x - w * 0.8} ${y - 1}Q${x} ${y + w * 0.55} ${x + w * 0.8} ${y - 1}`, 3.8);
}
const cheeks = (x1, x2, y, c = RED, r = 7) => `<circle cx="${x1}" cy="${y}" r="${r}" fill="${c}" opacity=".38"/><circle cx="${x2}" cy="${y}" r="${r}" fill="${c}" opacity=".38"/>`;
const sweat = (e, x, y) => (e === "bust" ? `<path d="M${x} ${y}q8 11 0 16q-8-5 0-16Z" fill="#8FC3DE" stroke="${INK}" stroke-width="2.6"/>` : "");

const WHO = {
  // Small and round, barely above the table.
  zosia(e) {
    const s = "#F6D3AE", h = "#D9792B";
    const tail = (k) => `<g transform="translate(80 0) scale(${k} 1)">` + Q("M34 74Q60 58 66 86Q72 112 54 124Q56 104 40 98Q28 88 34 74Z", h) + line("M46 80Q58 88 56 106", 2.6) + Q("M30 78L42 66L44 88Z", RED) + "</g>";
    return Q("M44 170Q44 146 66 142H94Q116 146 116 170Z", CREAM) + line("M50 154H110M48 163H112", 5, RED) + tail(1) + tail(-1) +
      Q("M80 50C112 50 122 74 120 100C118 126 100 140 80 140C60 140 42 126 40 100C38 74 48 50 80 50Z", s) +
      Q("M80 46C112 46 124 68 121 92C110 90 98 82 92 70C84 84 60 92 39 92C36 68 48 46 80 46Z", h) + line("M80 47Q84 58 92 69", 2.6) +
      cheeks(54, 106, 114, RED, 8) + look(e, 65, 95, 101, 8.5) + brow(e, 65, 95, 87, 6, "#9A4F18", 3.6) + line("M78 111Q80 114 83 111", 3) + mouth(e, 80, 121, 11, { gap: true }) +
      [[58, 108], [63, 112], [97, 112], [102, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="#A8602C"/>`).join("") + sweat(e, 116, 78);
  },
  // Lanky, ears sticking out, a cap worn backwards.
  kuba(e) {
    const s = "#EFC59A";
    return Q("M30 170Q32 142 60 136H100Q128 142 130 170Z", GREEN) + Q("M56 138Q80 160 104 138L100 128H60Z", "#25573D") + line("M72 152v14M88 152v14", 3.4, CREAM) +
      Q("M66 116V138Q80 148 94 138V116Z", s) + Q("M50 82Q36 72 34 86Q34 102 52 102ZM110 82Q124 72 126 86Q126 102 108 102Z", s) +
      Q("M52 54V96Q54 122 80 130Q106 122 108 96V54Z", s) + Q("M52 72Q56 84 54 88L49 86V58ZM108 72Q104 84 106 88L111 86V58Z", "#5B3520") +
      Q("M47 64Q44 22 80 22Q116 22 113 64Q80 52 47 64Z", BLUE) + Q("M47 64Q80 50 113 64V72Q80 60 47 72Z", CREAM) + line("M80 23Q74 38 76 54", 2.6) + Q("M66 57Q80 45 94 57Q80 53 66 57Z", s) +
      brow(e, 68, 93, 77, 7, "#5B3520", 4.5) + look(e, 68, 93, 89, 6.5) + line("M81 90L78 102H84", 3) + mouth(e, 81, 113, 11, { smirk: true }) + sweat(e, 112, 40);
  },
  // A pointed chin, a quiff, glasses on the forehead, a leather jacket.
  witek(e) {
    const s = "#E9B98C", h = INK;
    return Q("M24 170Q28 140 58 136H102Q132 140 136 170Z", "#4A2A22") + Q("M58 136L80 170L102 136L112 142L98 170H62L48 142Z", "#6B3D30") + Q("M66 136L80 158L94 136Z", CREAM) +
      Q("M67 114V136Q80 148 93 136V114Z", s) + Q("M46 66Q42 92 60 114Q74 132 80 132Q86 132 100 114Q118 92 114 66Q80 46 46 66Z", s) +
      Q("M44 78Q34 40 62 30Q58 18 70 12Q72 20 84 16Q104 10 118 30Q112 28 108 32Q124 46 116 78Q112 66 104 62Q84 66 70 54Q58 60 54 64Q46 68 44 78Z", h) + line("M72 24Q92 18 106 34M66 36Q80 32 92 42", 2.6, "#6A6260") +
      Q("M50 58Q64 50 77 57Q76 72 62 71Q50 70 50 58ZM83 57Q96 50 110 58Q110 70 98 71Q84 72 83 57Z", OCHRE) + line("M77 60Q80 57 83 60", 3.4) + line("M56 62l5 5M90 61l5 5", 2.6, CREAM) +
      brow(e, 65, 95, 82, 8, h, 5.5) + look(e, 65, 95, 92, 6.5, { lid: 1, skin: s }) + line("M80 90L85 103L78 104", 3) + mouth(e, 80, 115, 12, { smirk: true }) + (e === "calm" || e === "think" ? line("M90 111L108 103", 3, OCHRE) : "") + sweat(e, 121, 66);
  },
  // Pear-shaped, a flowered headscarf, glasses low on the nose.
  hela(e) {
    const s = "#F0CBA6";
    return Q("M22 170Q26 146 54 140H106Q134 146 138 170Z", "#6E4B7E") + line("M44 156Q80 174 116 156", 4, OCHRE) +
      Q("M80 22C118 22 130 56 128 90C127 122 112 146 80 146C48 146 33 122 32 90C30 56 42 22 80 22Z", RED) +
      Q("M80 44C104 44 112 62 114 86C118 114 104 134 80 134C56 134 42 114 46 86C48 62 56 44 80 44Z", s) + Q("M50 74Q54 46 80 45Q106 46 110 74Q98 56 80 60Q62 56 50 74Z", "#DAD5CC") + line("M80 46v13M66 49l3 11M94 49l-3 11", 2.6) +
      [[46, 44, CREAM], [80, 31, OCHRE], [114, 44, CREAM], [38, 78, OCHRE], [122, 78, OCHRE], [42, 112, CREAM], [118, 112, CREAM]].map(([x, y, c]) => flower(x, y, 7, c, INK)).join("") +
      Q("M80 142L58 164L74 166L80 150L86 166L102 164Z", RED) + `<circle cx="80" cy="145" r="6" fill="${RED}" ${L2}/>` +
      cheeks(56, 104, 106, RED, 9) + line("M50 92l-4-2M50 97l-5 1M110 92l4-2M110 97l5 1", 2.4) + brow(e, 64, 96, 75, 7, "#A9A296", 4.5) + look(e, 64, 96, 87, 6.5) +
      `<ellipse cx="66" cy="98" rx="12" ry="9" fill="#fff" fill-opacity=".28" ${L2}/><ellipse cx="94" cy="98" rx="12" ry="9" fill="#fff" fill-opacity=".28" ${L2}/>` + line("M78 97Q80 95 82 97", 3) + Q("M74 104Q80 96 86 104Q88 111 80 111Q72 111 74 104Z", "#E8B48C") + mouth(e, 80, 121, 11) + sweat(e, 122, 50);
  },
  // A storm of curls, huge glasses, a roll-neck.
  ola(e) {
    const s = "#C98B5E", h = "#3A2119";
    const curls = [[38, 72, 17], [34, 96, 16], [44, 48, 18], [62, 32, 18], [84, 26, 18], [106, 34, 18], [120, 52, 18], [126, 76, 17], [126, 98, 16], [42, 116, 13], [118, 116, 13]];
    return curls.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${h}" ${L2}/>`).join("") + `<ellipse cx="80" cy="76" rx="44" ry="46" fill="${h}"/>` +
      Q("M28 170Q32 144 60 138H100Q128 144 132 170Z", OCHRE) + Q("M64 122H96V142Q80 152 64 142Z", OCHRE) + line("M65 130Q80 137 95 130M65 137Q80 144 95 137", 2.4) +
      Q("M52 68V96Q54 124 80 130Q106 124 108 96V68Q80 52 52 68Z", s) + curls.slice(3, 6).map(([x, y]) => `<circle cx="${x}" cy="${y + 26}" r="12" fill="${h}"/>`).join("") + line("M54 58q8-8 14 0M74 50q8-8 14 0M96 56q7-7 13 1M36 88q-6 8 2 14M124 86q6 8-2 14", 2.6, "#7A4E3A") +
      brow(e, 65, 95, 76, 7, h, 5) + look(e, 65, 95, 90, 7) + `<rect x="51" y="79" width="26" height="22" rx="7" fill="none" stroke="${RED}" stroke-width="4.5"/><rect x="83" y="79" width="26" height="22" rx="7" fill="none" stroke="${RED}" stroke-width="4.5"/>` + line("M77 87Q80 84 83 87", 4, RED) +
      line("M80 96Q84 105 77 105", 3) + mouth(e, 80, 115, 12) + sweat(e, 118, 58);
  },
  // Built like a wardrobe: a square jaw, a beard, a checked shirt.
  marek(e) {
    const s = "#E5B387", h = "#6D6A66", id = "plaid";
    return `<defs><pattern id="${id}" width="22" height="22" patternUnits="userSpaceOnUse"><rect width="22" height="22" fill="${RED}"/><path d="M0 5h22M5 0v22" stroke="${INK}" stroke-width="6" opacity=".55"/><path d="M0 16h22M16 0v22" stroke="${CREAM}" stroke-width="1.8" opacity=".8"/></pattern></defs>` +
      Q("M8 170Q12 138 48 132H112Q148 138 152 170Z", `url(#${id})`) + Q("M54 132L80 160L106 132L96 120H64Z", CREAM) +
      Q("M42 80Q32 78 33 90Q35 102 46 102ZM118 80Q128 78 127 90Q125 102 114 102Z", s) + Q("M44 44Q80 30 116 44V104Q112 132 80 134Q48 132 44 104Z", s) +
      Q("M42 64Q38 28 80 27Q122 28 118 64Q114 54 104 52Q80 56 56 52Q46 54 42 64Z", h) + line("M58 32l-2 14M72 29v15M88 29v15M102 32l2 14", 2.4, "#A5A19B") +
      Q("M44 88Q50 98 60 97Q80 90 100 97Q110 98 116 88V110Q112 142 80 144Q48 142 44 110Z", h) + brow(e, 63, 97, 68, 9, "#4B4845", 7) + look(e, 63, 97, 80, 6.2, { lid: 1, skin: s }) + Q("M80 78L72 94Q80 99 88 94Z", s) +
      (e === "win" || e === "wow" ? "" : Q("M66 107Q80 100 94 107Q92 118 80 118Q68 118 66 107Z", s)) + mouth(e, 80, 111, 11, { flat: true }) + line("M58 120l3 12M70 126l2 12M90 126l-2 12M102 120l-3 12", 2.4, "#A5A19B") + sweat(e, 124, 54);
  },
  // An egg: bald, hair at the sides, bushy brows, a bow tie.
  profesor(e) {
    const s = "#F2CFAE", h = "#EDE7DB";
    return Q("M26 170Q30 146 58 140H102Q130 146 134 170Z", "#7B6243") + Q("M58 140L80 168L102 140L94 130H66Z", PAPER) + line("M40 158l6 8M118 166l6-8", 2.6) + Q("M80 150L60 140V162ZM80 150L100 140V162Z", BLUE) + `<circle cx="80" cy="150" r="5" fill="${BLUE}" ${L2}/>` + [[67, 148], [68, 155], [93, 148], [92, 155]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${CREAM}"/>`).join("") +
      Q("M46 74Q26 62 24 80Q14 88 26 98Q22 112 38 112Q46 116 52 106ZM114 74Q134 62 136 80Q146 88 134 98Q138 112 122 112Q114 116 108 106Z", h) +
      Q("M80 14C108 14 118 48 116 84C114 116 100 136 80 136C60 136 46 116 44 84C42 48 52 14 80 14Z", s) + line("M66 34Q80 28 94 34M64 44Q80 38 96 44", 2.4, "#B98A62") + line("M60 24Q66 18 72 18", 3.4, PAPER) +
      `<circle cx="64" cy="84" r="14" fill="#fff" fill-opacity=".35" ${L2}/><circle cx="96" cy="84" r="14" fill="#fff" fill-opacity=".35" ${L2}/>` + line("M78 82Q80 80 82 82", 3.4) + look(e, 64, 96, 84, 6.5) + brow(e, 63, 97, 63, 10, "#CFC7B8", 9) +
      Q("M80 86Q88 100 82 104Q74 105 73 100Q74 96 80 86Z", "#EDBE97") + mouth(e, 80, 121, 11) + Q("M80 107Q66 104 58 116Q70 120 80 113Q90 120 102 116Q94 104 80 107Z", h) + sweat(e, 118, 44);
  },
  // Long and narrow, a top hat, a monocle, a waxed moustache.
  hrabia(e) {
    const s = "#EBC7A8", h = INK;
    return Q("M20 170Q30 142 56 138H104Q130 142 140 170Z", INK) + Q("M52 138L40 116Q56 122 66 140L80 164L94 140Q104 122 120 116L108 138L96 170H64Z", "#7A2230") + Q("M66 136L80 162L94 136Z", PAPER) + `<circle cx="80" cy="151" r="3" fill="${INK}"/>` +
      Q("M70 118V138Q80 146 90 138V118Z", s) + Q("M56 62V94Q58 118 74 130Q80 134 86 130Q102 118 104 94V62Z", s) + Q("M56 62V88Q50 84 50 74V60ZM104 62V88Q110 84 110 74V60Z", h) +
      Q("M50 8Q80 2 110 8L106 56H54Z", INK) + Q("M53 42H107L106 56H54Z", RED) + Q("M34 56Q80 46 126 56Q126 66 118 66Q80 56 42 66Q34 66 34 56Z", INK) + line("M62 12L64 38", 4, "#5A524E") +
      brow(e, 67, 93, 74, 7, h, 4) + look(e, 67, 93, 85, 6.2, { lid: 1, skin: s }) + `<circle cx="93" cy="85" r="12" fill="#fff" fill-opacity=".3" stroke="${OCHRE}" stroke-width="4"/>` + line("M104 90Q112 116 104 136", 2.6, OCHRE) + line("M80 84Q74 102 72 103Q76 107 83 105", 3) +
      mouth(e, 80, 118, 9, { flat: true }) + Q("M80 109Q70 106 62 112Q50 118 44 104Q44 122 62 120Q74 118 80 113Q86 118 98 120Q116 122 116 104Q110 118 98 112Q90 106 80 109Z", h) + sweat(e, 118, 74);
  },
};

/** A cut-out: a paper edge round the whole character. */
const cutOut = (body) =>
  `<defs><filter id="cut" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="4.5" result="d"/><feFlood flood-color="${PAPER}"/><feComposite in2="d" operator="in" result="p"/><feMerge><feMergeNode in="p"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><g filter="url(#cut)">${body}</g>`;

/** You: an eye on a red disc, shut after a fura. */
const you = (shut) =>
  `<circle cx="37" cy="37" r="34.5" fill="${PAPER}"/><circle cx="37" cy="37" r="31" fill="${shut ? "#8E8078" : RED}" stroke="${INK}" stroke-width="2.6"/>` +
  (shut
    ? `<path d="M17 34Q37 54 57 34M22 42l-4 7M37 46v8M52 42l4 7" stroke="${PAPER}" stroke-width="5" fill="none" stroke-linecap="round"/>`
    : `<path d="M13 38Q37 11 61 38Q37 63 13 38Z" fill="${PAPER}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><circle cx="37" cy="37" r="10.5" fill="${BLUE}"/><circle cx="37" cy="37" r="5" fill="${INK}"/><circle cx="40.5" cy="33.5" r="2.2" fill="${PAPER}"/>`);

// --- Files -------------------------------------------------------------------------

/** [name, view box x, y, w, h, body, pixels per unit] */
const shots = [];
for (const [suffix, k] of [["", BIG], ["-sm", SMALL]]) {
  for (const who of Object.keys(WHO)) for (const e of FACES) shots.push([`${who}-${e}${suffix}`, -6, -4, 172, 176, cutOut(WHO[who](e)), k]);
  for (const shut of [false, true]) shots.push([`you-${shut ? "shut" : "open"}${suffix}`, 0, 0, 74, 74, you(shut), k * 2.3]);
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();
  let bytes = 0;
  for (const [name, x, y, w, h, body, k] of shots) {
    const [width, height] = [Math.round(w * k), Math.round(h * k)];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${w} ${h}">${body}</svg>`;
    const url = await page.evaluate(
      async ([svg, width, height]) => {
        const img = new Image();
        img.src = "data:image/svg+xml," + encodeURIComponent(svg);
        await img.decode();
        const c = Object.assign(document.createElement("canvas"), { width, height });
        c.getContext("2d").drawImage(img, 0, 0);
        return c.toDataURL("image/webp", 0.9);
      },
      [svg, width, height]
    );
    if (!url.startsWith("data:image/webp")) throw new Error("this browser does not write WebP");
    const file = path.join(OUT, `${name}.webp`);
    fs.writeFileSync(file, url.split(",")[1], "base64");
    bytes += fs.statSync(file).size;
  }
  await browser.close();
  console.log(`assets/people: ${shots.length} files, ${Math.round(bytes / 1024)} kB`);
})();
