import { threshold } from "../../ai/policies";
import { withPreset } from "../../engine/presets";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { GameController } from "../../game/GameController";
import { INSTANT } from "../../game/pace";
import { makeSetup } from "../../game/setup";
import type { GameSnapshot } from "../../game/TableGame";
import { pl } from "../../i18n/pl";
import { hintFor } from "../hints";
import { seatA11y } from "../OpponentSeat";
import { CARD_DIM } from "../../ui/cards";
import { bubbleSpot, captionWidth, cardMargin, fanCard, fanShift, handRoom, handSize, headSize, isLow, middleOf, opponentsOf, seatHeight, seatSize, seatSpots, seatWidth } from "../layout";
import { caption, eventText, headline, statusLabel } from "../texts";

async function play(rules: Rules, bots: string[], seed = 3): Promise<GameSnapshot[]> {
  const g = new GameController(makeSetup(rules, bots as never, "match", seed), {
    sleep: () => Promise.resolve(),
    pace: INSTANT,
    decide: async (_s, v, r) => threshold(17)(v, r),
  });
  const all: GameSnapshot[] = [];
  g.subscribe(() => all.push(g.getSnapshot()));
  for (let i = 0; i < 3000; i++) {
    await g.idle();
    const s = g.getSnapshot();
    if (s.phase === "matchEnd") break;
    if (s.phase === "roundEnd") g.nextRound();
    else if (s.phase === "myTurn") (s.view.myValue.total < 16 ? g.hit : g.stand)();
  }
  return all;
}

const FORBIDDEN_FORMS = /(łeś|łaś|eś |aś )/;

describe("table texts", () => {
  it("describe every moment, neutrally", async () => {
    for (const rules of [{ ...DEFAULT_RULES, target: 3 }, { ...PRESETS.bank, target: 3 }]) {
      const snaps = await play(rules, ["ola", "hela", "witek"]);
      for (const s of snaps) {
        const c = caption(s);
        expect(typeof c).toBe("string");
        expect(c).not.toMatch(FORBIDDEN_FORMS);
        for (const { event } of s.lastEvents) expect(eventText(event, s) ?? "").not.toMatch(FORBIDDEN_FORMS);
        for (const seat of s.seats) statusLabel(seat);
        if (s.result) {
          const h = headline(s);
          expect(h.title.length).toBeGreaterThan(0);
          expect(h.title + h.sub).not.toMatch(FORBIDDEN_FORMS);
        }
      }
      const end = snaps[snaps.length - 1];
      expect(end.phase).toBe("matchEnd");
      expect(headline(end).title).toMatch(/Partia dla Ciebie!|Partię wygrywa/);
    }
  });

  it("name Pontoon's hands (why a lower total wins) in the seats' labels", async () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 40 && seen.size < 2; seed++) {
      for (const s of await play({ ...withPreset(DEFAULT_RULES, "pontoon"), target: 3 }, ["ola", "hela", "witek"], seed)) {
        for (const seat of s.seats) {
          if (!seat.value?.special) continue;
          seen.add(seat.value.special);
          expect(seatA11y(seat)).toContain(pl.table.specials[seat.value.special]);
        }
      }
    }
    expect([...seen].sort()).toEqual(["fiveCard", "pontoon"]);
  });

  it("offer a tip only once per kind", async () => {
    const snaps = await play({ ...DEFAULT_RULES, target: 2 }, ["ola"]);
    const my = snaps.find((s) => s.phase === "myTurn")!;
    expect(hintFor(my, [])).toBe(my.view.myValue.total === 21 ? "first21" : "firstTurn");
    expect(hintFor(my, ["firstTurn", "first21"])).toBeNull();
  });
});

describe("layout", () => {
  // Felts of a 360 × 640 and a 360 × 800 phone, and a bigger one.
  it.each([
    [360, 440],
    [360, 540],
    [360, 600],
    [412, 700],
  ])("seats every rival inside a %i × %i felt without covering anyone", (w, h) => {
    for (let n = 1; n <= 7; n++) {
      const spots = seatSpots(n, h);
      expect(spots).toHaveLength(n);
      const seatH = seatHeight(n, h);
      // What a seat draws: at most three cards / a short name wide in the arc.
      const drawn = Math.min(seatWidth(n, w), n >= 5 ? Infinity : Math.max(72, headSize(n, h)));
      const boxes = spots.map((p) => ({ l: p.x * w - drawn / 2, r: p.x * w + drawn / 2, t: p.top, b: p.top + seatH }));
      for (const x of boxes) {
        expect(x.l).toBeGreaterThanOrEqual(-1);
        expect(x.r).toBeLessThanOrEqual(w + 1);
        expect(x.t).toBeGreaterThanOrEqual(12); // room for the bank's mark
        expect(x.b).toBeLessThanOrEqual(h - handRoom(h) + 4); // my hand
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) {
          const [p, q] = [boxes[i], boxes[j]];
          const over = Math.min(p.r, q.r) - Math.max(p.l, q.l) > 1 && Math.min(p.b, q.b) - Math.max(p.t, q.t) > 1;
          expect([n, i, j, over]).toEqual([n, i, j, false]);
        }
      // A long hand (as wide as its seat) stays on the screen.
      for (const p of spots) {
        expect(p.x * w - seatWidth(n, w) / 2).toBeGreaterThanOrEqual(0);
        expect(p.x * w + seatWidth(n, w) / 2).toBeLessThanOrEqual(w);
      }
      // The stock lies under whoever sits in the middle, the caption under the stock,
      // with room for the trainer above my hand.
      const m = middleOf(n, h);
      const half = isLow(h) ? 17 : 25; // the stock's
      const above = boxes.filter((x) => x.l < w / 2 + half && x.r > w / 2 - half).map((x) => x.b);
      expect(m.stock).toBeGreaterThanOrEqual(Math.max(0, ...above));
      expect(m.caption).toBeGreaterThan(m.stock + 40);
      expect(h - handRoom(h) - m.caption).toBeGreaterThanOrEqual(88);
      // The caption (up to two lines) keeps clear of the seats beside it.
      const cw = captionWidth(n, w, h);
      expect(cw).toBeGreaterThanOrEqual(150);
      expect(cw).toBeLessThanOrEqual(w - 20);
      for (const p of spots)
        if (p.top < m.caption + 46 && p.top + seatH > m.caption) expect(Math.abs(p.x * w - w / 2) - 45).toBeGreaterThanOrEqual(cw / 2 - 0.001);
    }
    expect(seatSize(3)).toBe("lg");
    expect(seatSize(7)).toBe("sm");
  });

  it.each([
    [360, 440],
    [360, 540],
    [360, 600],
    [412, 700],
  ])("a remark hides nobody else's head, nor the caption, nor my hand (%i × %i)", (w, h) => {
    for (let n = 1; n <= 7; n++) {
      const size = headSize(n, h);
      const heads = seatSpots(n, h).map((p) => ({ l: p.x * w - size / 2, r: p.x * w + size / 2, t: p.top, b: p.top + size }));
      for (let i = 0; i < n; i++) {
        const b = bubbleSpot(i, n, w, h);
        expect(b.width).toBeGreaterThanOrEqual(118);
        expect(b.left).toBeGreaterThanOrEqual(8);
        expect(b.left + b.width).toBeLessThanOrEqual(w - 8 + 0.001);
        // The longest remark: 36 characters, some 8.6 px each, 19 px a line.
        const lines = Math.ceil(36 / Math.floor((b.width - 27) / 8.6)) + (b.width < 150 ? 1 : 0);
        const high = 18 + 19 * lines;
        const box = { l: b.left, r: b.left + b.width, t: b.place === "above" ? b.y - high : b.y, b: b.place === "above" ? b.y : b.y + high };
        expect([n, i, box.t >= -61]).toEqual([n, i, true]); // not under the phone's status bar
        expect([n, i, box.b <= middleOf(n, h).caption + 4]).toEqual([n, i, true]);
        heads.forEach((x, j) => {
          if (j === i) return;
          const over = Math.min(box.r, x.r) - Math.max(box.l, x.l) > 2 && Math.min(box.b, x.b) - Math.max(box.t, x.t) > 2;
          expect([n, i, j, over]).toEqual([n, i, j, false]);
        });
        // The tail points at whoever speaks.
        if (typeof b.tail === "number") {
          expect(b.left + b.tail).toBeCloseTo(seatSpots(n, h)[i].x * w);
          expect(b.tail).toBeGreaterThanOrEqual(14);
          expect(b.tail).toBeLessThanOrEqual(b.width - 14);
        } else expect(b.tail === "left" ? b.left - heads[i].r : heads[i].l - box.r).toBeCloseTo(8);
      }
    }
  });

  it("fits a row of any number of cards in its column", () => {
    for (const width of [70, 104, 200])
      for (let n = 1; n <= 12; n++) {
        const margin = cardMargin(n, 30, width, 12);
        expect(margin).toBeLessThanOrEqual(n > 1 ? -12 : 0);
        if (n * 4 + 26 <= width) expect(30 + (n - 1) * (30 + margin)).toBeLessThanOrEqual(width + 0.001);
      }
  });

  it("orders the rivals from my left", () => {
    expect(opponentsOf(4, 0)).toEqual([1, 2, 3]);
    expect(opponentsOf(4, 2)).toEqual([3, 0, 1]);
  });

  it.each([
    [360, 440],
    [360, 540],
    [360, 600],
    [412, 700],
  ])("fans any hand symmetrically beside its total (%i × %i)", (w, h) => {
    for (let n = 1; n <= 12; n++) {
      const d = CARD_DIM[handSize(h, n)];
      const cards = Array.from({ length: n }, (_, i) => fanCard(i, n, d.w, w));
      expect(cards[0].rotate).toBeCloseTo(-cards[n - 1].rotate);
      expect(cards[0].dx).toBeCloseTo(-cards[n - 1].dx);
      const shift = fanShift(n, d.w, w);
      for (const c of cards) {
        // The leaning card's box.
        const a = (Math.abs(c.rotate) * Math.PI) / 180;
        const half = (d.w * Math.cos(a) + d.h * Math.sin(a)) / 2;
        expect(w / 2 + shift + c.dx - half).toBeGreaterThanOrEqual(2);
        expect(w / 2 + shift + c.dx + half).toBeLessThanOrEqual(w - 76); // the total: 60 px, 18 from the edge
        // Above the buttons: the fan sits 16 px over them.
        expect(c.dy + (d.w * Math.sin(a) + d.h * (Math.cos(a) - 1)) / 2).toBeLessThanOrEqual(16);
        // Enough of every card shows its number.
        if (n > 1 && n <= 9) expect(cards[1].dx - cards[0].dx).toBeGreaterThanOrEqual(d.w * 0.2);
      }
    }
  });
});
