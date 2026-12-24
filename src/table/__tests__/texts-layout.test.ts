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
import { bubbleSpot, cardMargin, fanCard, fanShift, FRONT, HAND_BOTTOM, handSize, opponentsOf, tableLayout } from "../layout";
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

/** Phones, in dp, with their system bars. */
const PHONES: [number, number, number, number][] = [
  [320, 568, 20, 0],
  [360, 640, 24, 24],
  [360, 640, 24, 48],
  [360, 740, 24, 48],
  [360, 800, 24, 48],
  [393, 852, 59, 34],
  [412, 915, 32, 24],
];

describe("layout", () => {
  it.each(PHONES)("seats every rival at a %i × %i table without covering anyone", (w, h, top, bottom) => {
    for (let n = 1; n <= 7; n++) {
      const l = tableLayout(n, w, h, { top, bottom });
      expect(l.seats).toHaveLength(n);
      const frontH = l.compact ? FRONT.compact : FRONT.roomy;
      for (const x of l.seats) {
        // The head: under the bar, its shoulders behind the table's edge.
        expect(x.top).toBeGreaterThanOrEqual(l.bar + 44 - 8);
        expect(x.raised ? x.top + x.head : x.top + x.head - 4).toBeLessThanOrEqual(l.edge + 0.001);
        // Most of it on the screen (the drawing has empty sides).
        expect(x.x - x.head * 0.42).toBeGreaterThanOrEqual(0);
        expect(x.x + x.head * 0.42).toBeLessThanOrEqual(w);
        // The front: on the cloth under the hem, on the screen, three cards wide.
        expect(x.front.top).toBeGreaterThanOrEqual(l.edge + l.hem.top + l.hem.height);
        expect(x.front.left).toBeGreaterThanOrEqual(2);
        expect(x.front.left + x.front.width).toBeLessThanOrEqual(w - 2);
        expect(x.front.width).toBeGreaterThanOrEqual(w < 360 ? 62 : 74);
        expect(x.front.top + frontH).toBeLessThanOrEqual(l.middle.top);
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < i; j++) {
          const [p, q] = [l.seats[i], l.seats[j]];
          const over = Math.min(p.front.left + p.front.width, q.front.left + q.front.width) - Math.max(p.front.left, q.front.left) > 1 && Math.abs(p.front.top - q.front.top) < frontH;
          expect([n, i, j, over]).toEqual([n, i, j, false]);
          // Faces of one row: at least three quarters of each is free.
          if (p.raised === q.raised) expect(Math.abs(p.x - q.x)).toBeGreaterThanOrEqual(p.head * 0.72);
        }
      // The stock: beside or above the caption, never over a seat or my hand.
      const stock = { l: l.stock.left, r: l.stock.left + 46, t: l.stock.top, b: l.stock.top + 67 };
      expect(stock.t).toBeGreaterThanOrEqual(Math.max(...l.seats.map((x) => x.front.top)) + frontH);
      expect(stock.b <= l.middle.top || stock.r <= l.middle.left).toBe(true);
      // The caption with the trainer under it (84 px) above my hand; where
      // there is less, the caption gives way to the trainer (some 60 px).
      const room = l.middle.bottom - l.middle.top;
      expect(l.tight).toBe(room < 84);
      expect([n, room >= (h < 600 ? 45 : 61)]).toEqual([n, true]);
      if (n <= 3 && h >= 640) expect(l.tight).toBe(false);
      if (h >= 740) expect(l.tight).toBe(false);
      expect(l.middle.bottom).toBe(l.rail - HAND_BOTTOM - CARD_DIM[l.hand].h - 10);
      // The buttons: whole, over the system bar.
      expect(l.rail + 12 + l.button + 5).toBeLessThanOrEqual(h - bottom);
    }
  });

  it.each(PHONES)("a remark over the heads points at its own (%i × %i)", (w, h, top, bottom) => {
    for (let n = 1; n <= 7; n++) {
      const l = tableLayout(n, w, h, { top, bottom });
      for (let i = 0; i < n; i++) {
        const b = bubbleSpot(i, l.seats, w);
        const seat = l.seats[i];
        expect(b.width).toBeGreaterThanOrEqual(200);
        expect(b.left).toBeGreaterThanOrEqual(8);
        expect(b.left + b.width).toBeLessThanOrEqual(w - 8 + 0.001);
        // Over everybody's head (no face is hidden), two lines of it on the screen.
        for (const x of l.seats) expect(b.bottom).toBeLessThanOrEqual(x.top + x.head * 0.12);
        expect(b.bottom - 57).toBeGreaterThanOrEqual(0);
        expect(b.left + b.tail).toBeCloseTo(seat.x);
        expect(b.tail).toBeGreaterThanOrEqual(14);
        expect(b.tail).toBeLessThanOrEqual(b.width - 14);
        // The tail reaches the speaker, and ends above the eyes.
        expect(b.bottom + b.reach).toBeGreaterThanOrEqual(seat.top + seat.head * 0.05);
        expect(b.bottom + b.reach).toBeLessThanOrEqual(seat.top + seat.head * 0.25);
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

  it.each(PHONES)("fans any hand symmetrically beside its total (%i × %i)", (w, h, top, bottom) => {
    const l = tableLayout(3, w, h, { top, bottom });
    for (let n = 1; n <= 12; n++) {
      const d = CARD_DIM[handSize(l, n)];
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
        // Above the buttons.
        expect(c.dy + (d.w * Math.sin(a) + d.h * (Math.cos(a) - 1)) / 2).toBeLessThanOrEqual(HAND_BOTTOM + 4);
        // Enough of every card shows its number.
        if (w >= 360 && n > 1 && n <= 9) expect(cards[1].dx - cards[0].dx).toBeGreaterThanOrEqual(d.w * 0.2);
      }
    }
  });
});
