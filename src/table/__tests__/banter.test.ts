import { LINES, PERSONAS } from "../../ai/personas";
import { threshold } from "../../ai/policies";
import { cardOf, makeDeck, type Card } from "../../engine/cards";
import { dealRound } from "../../engine/round";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { GameController, type SavedGame } from "../../game/GameController";
import { INSTANT, PACES } from "../../game/pace";
import { makeSetup } from "../../game/setup";
import type { GameSnapshot } from "../../game/TableGame";
import { DICTIONARIES, LANGS } from "../../i18n";
import { Banter, endFace, faceOf, HOLD_MS, lastWord, QUIET, seenOf, type BanterState, type Seen, type SeenSeat } from "../banter";

/** A clock moved by hand, with the timers due on the way. */
function clock() {
  let now = 0;
  let timers: { at: number; fn: () => void }[] = [];
  return {
    now: () => now,
    later: (fn: () => void, ms: number) => {
      const t = { at: now + ms, fn };
      timers.push(t);
      return () => void (timers = timers.filter((x) => x !== t));
    },
    pass(ms: number) {
      now += ms;
      const due = timers.filter((x) => x.at <= now);
      timers = timers.filter((x) => x.at > now);
      due.forEach((x) => x.fn());
    },
    pending: () => timers.length,
  };
}

const seat = (n: number, more: Partial<SeenSeat> = {}): SeenSeat => ({ seat: n, bot: n > 0, cards: 1, status: "waiting", persian: false, thinking: false, ...more });
const table = (more: Partial<Seen> = {}): Seen => ({ phase: "othersTurn", roundNo: 2, seats: [0, 1, 2, 3].map((n) => seat(n)), events: [], ...more });
const withSeat = (n: number, more: Partial<SeenSeat>) => [0, 1, 2, 3].map((x) => seat(x, x === n ? more : {}));

/** A salt under which the rival's ordinary move is (not) commented on. */
function saltFor(t: "hit" | "stand", speaks: boolean): number {
  for (let salt = 0; salt < 500; salt++) {
    const b = new Banter({ say: true, salt, ...clock() });
    b.feed(table());
    b.feed(table({ seats: withSeat(1, { cards: 3 }), events: [{ id: 5, t, seat: 1 }] }));
    if ((b.get().said !== null) === speaks) return salt;
  }
  throw new Error("no such salt");
}

/** A round where rival 1 holds 10 + 9 and draws `card`; then everyone stops. */
function gameWith(card: Card, rules: Rules): { saved: SavedGame } {
  const top = [cardOf(5, 0), cardOf(10, 1), cardOf(6, 2), cardOf(9, 3), card];
  const deck = [...top, ...makeDeck(rules.deck).filter((c) => !top.includes(c))];
  // Dealt from seat 1 (the dealer is me): 1 gets 5♥, 2 gets 10♦, 3 gets 6♣, I get 9♠.
  const round = dealRound(rules, 4, deck, 0, null);
  round.hands[1] = [cardOf(10, 1), cardOf(9, 0)];
  round.hands[2] = [cardOf(5, 0)];
  const setup = makeSetup(rules, ["ola", "hela", "witek"], "match", 1);
  const match = { v: 1 as const, rules, seats: 4, scores: [0, 0, 0, 0], round, roundNo: 2, dealer: 0, bank: null, seedBase: 1, winner: null };
  return { saved: { v: 1, setup, match, roundStart: match, decisions: [], botRng: 1, engineVersion: 1, shown: false } };
}

/** What the table shows during that round, and for how long (each pause). */
async function shownRound(card: Card, rules: Rules): Promise<{ snap: GameSnapshot; ms: number }[]> {
  const { saved } = gameWith(card, rules);
  let drew = false;
  const all: { snap: GameSnapshot; ms: number }[] = [];
  let g: GameController | null = null;
  g = new GameController(
    saved.setup,
    {
      sleep: async (ms) => {
        await Promise.resolve();
        all.push({ snap: g!.getSnapshot(), ms });
      },
      pace: { ...PACES.normal },
      // Rival 1 draws once and stops; the others stop at once.
      decide: async (_s, v, rng) => {
        const hit = v.me === 1 && !drew;
        if (hit) drew = true;
        return { action: hit ? ("hit" as const) : ("stand" as const), rng };
      },
    },
    saved
  );
  await g.idle();
  all.push({ snap: g.getSnapshot(), ms: 1000 }); // my turn
  g.stand();
  await g.idle();
  all.push({ snap: g.getSnapshot(), ms: 0 });
  return all;
}

describe("a hidden fura", () => {
  const rules: Rules = { ...DEFAULT_RULES, bustRevealed: false };
  const run = (shown: { snap: GameSnapshot; ms: number }[], salt: number) => {
    const time = clock();
    const b = new Banter({ say: true, salt, ...time });
    const out: { faces: string[]; said: BanterState["said"]; ms: number }[] = [];
    for (const { snap, ms } of shown) {
      if (snap.phase === "showdown" || snap.phase === "roundEnd") break;
      const seen = seenOf(snap);
      b.feed(seen);
      out.push({ faces: seen.seats.map((x) => faceOf(x, b.get())), said: b.get().said, ms });
      time.pass(ms);
    }
    return out;
  };

  it("looks and sounds exactly like a hand that stopped", async () => {
    // 10 + 9 + 10 = 29 (fura) and 10 + 9 + 2 = 21 (it stops).
    const [bust, fine] = [await shownRound(cardOf(10, 3), rules), await shownRound(cardOf(2, 3), rules)];
    expect(bust[bust.length - 1].snap.result?.values[1].bust).toBe(true);
    expect(fine[fine.length - 1].snap.result?.values[1].bust).toBe(false);
    let remarks = 0;
    for (let salt = 0; salt < 200; salt++) {
      const [a, b] = [run(bust, salt), run(fine, salt)];
      expect(a.length).toBeGreaterThan(4);
      expect(a).toEqual(b);
      expect(a.flatMap((x) => x.faces)).not.toContain("bust");
      expect(a.map((x) => x.said?.line)).not.toContain("bust");
      if (a.some((x) => x.said)) remarks++;
    }
    expect(remarks).toBeGreaterThan(50); // it did say something to compare
  });

  it("is regretted once its cards are shown, once", async () => {
    const shown = await shownRound(cardOf(10, 3), rules);
    const time = clock();
    const b = new Banter({ say: true, salt: 1, ...time });
    const lines: string[] = [];
    b.subscribe(() => b.get().said && lines.push(b.get().said!.line));
    for (const { snap } of shown) {
      b.feed(seenOf(snap));
      time.pass(3000);
    }
    expect(lines.filter((l) => l === "bust")).toEqual(["bust"]);
  });

  it("shows on a face only together with the cards, also while they are being shown", async () => {
    const shown = await shownRound(cardOf(10, 3), rules);
    const during = shown.filter((x) => x.snap.phase === "showdown");
    expect(during.length).toBeGreaterThan(1);
    // Rival 1 plays (and shows) first: at first nobody's, then its cards.
    const furas = shown.map(({ snap }) => faceOf(seenOf(snap).seats[1], QUIET) === "bust");
    expect(furas).toEqual(shown.map(({ snap }) => snap.seats[1].hand !== undefined));
    expect(new Set(furas)).toEqual(new Set([false, true]));
  });

  it("of mine is not noticed by the rivals", () => {
    const snap = { rules, me: 0, phase: "othersTurn", roundNo: 1, lastEvents: [], seats: [{ seat: 0, persona: null, status: "bust", cards: 3, persian: false, thinking: false }] } as unknown as GameSnapshot;
    expect(seenOf(snap).seats[0].status).toBe("stood");
    expect(seenOf({ ...snap, rules: DEFAULT_RULES }).seats[0].status).toBe("bust");
  });
});

describe("faces", () => {
  it("follow what the table shows", () => {
    expect(faceOf(seat(1), QUIET)).toBe("calm");
    expect(faceOf(seat(1, { thinking: true }), QUIET)).toBe("think");
    expect(faceOf(seat(1, { status: "stood" }), QUIET)).toBe("calm");
    expect(faceOf(seat(1, { status: "bust" }), QUIET)).toBe("bust");
    expect(faceOf(seat(1, { persian: true, status: "stood" }), QUIET)).toBe("win");
    expect(faceOf(seat(1, { thinking: true }), { said: null, persian: 2 })).toBe("wow");
    expect(faceOf(seat(1, { status: "bust" }), { said: null, persian: 2 })).toBe("bust");
    expect(faceOf(seat(1), { said: { id: 1, seat: 1, line: "hello" }, persian: null })).toBe("win");
  });

  it("are the same after every card that is not a shown fura", async () => {
    for (const rules of [DEFAULT_RULES, { ...PRESETS.bank, target: 3 }]) {
      const g = new GameController(makeSetup({ ...rules, target: 3 }, ["ola", "hela", "witek"], "match", 5), {
        sleep: () => Promise.resolve(),
        pace: INSTANT,
        decide: async (_s, v, r) => threshold(17)(v, r),
      });
      let hits = 0;
      const look = () => {
        const seen = seenOf(g.getSnapshot());
        const last = seen.events[seen.events.length - 1];
        if (seen.phase === "roundEnd" || seen.phase === "matchEnd" || last?.t !== "hit" || !seen.seats[last.seat!].bot) return;
        hits++;
        expect(["calm", "think"]).toContain(faceOf(seen.seats[last.seat!], QUIET));
      };
      g.subscribe(look);
      for (let i = 0; i < 400 && g.getSnapshot().phase !== "matchEnd"; i++) {
        await g.idle();
        const s = g.getSnapshot();
        if (s.phase === "roundEnd") g.nextRound();
        else if (s.phase === "myTurn") (s.view.myValue.total < 15 ? g.hit : g.stand)();
      }
      expect(hits).toBeGreaterThan(5);
    }
  });
});

describe("remarks", () => {
  it("a new match begins with a hello; a resumed game and later rounds do not", () => {
    const deal = (roundNo: number, id = 4): Seen => table({ phase: "dealing", roundNo, events: [{ id, t: "deal", seat: 1 }] });
    const b = new Banter({ say: true, salt: 3, ...clock() });
    b.feed(deal(1));
    expect(b.get().said?.line).toBe("hello");
    expect(b.get().said!.seat).toBeGreaterThan(0); // a rival, never me
    b.feed(deal(2, 9));
    expect(b.get().said).toBeNull();
    b.feed(table({ phase: "matchEnd", roundNo: 2 }));
    b.feed(deal(1, 14)); // the rematch
    expect(b.get().said?.line).toBe("hello");
    const resumed = new Banter({ say: true, salt: 3, ...clock() });
    resumed.feed(table({ roundNo: 1, seats: withSeat(1, { status: "bust" }), events: [{ id: 5, t: "bust", seat: 1 }] }));
    expect(resumed.get().said).toBeNull();
  });

  it("one at a time: a light one waits, a fura interrupts; each goes away by itself", () => {
    const time = clock();
    const b = new Banter({ say: true, salt: saltFor("stand", true), ...time });
    b.feed(table());
    const stood = withSeat(1, { status: "stood", cards: 3 });
    b.feed(table({ seats: stood, events: [{ id: 5, t: "stand", seat: 1 }] }));
    expect(b.get().said).toMatchObject({ seat: 1, line: "stand" });
    time.pass(200);
    const said = b.get().said;
    for (let id = 6; id < 30; id++) b.feed(table({ seats: withSeat(2, { cards: 3, status: "stood" }), events: [{ id, t: "stand", seat: 2 }] }));
    expect(b.get().said).toBe(said);
    b.feed(table({ seats: withSeat(3, { status: "bust", cards: 3 }), events: [{ id: 30, t: "hit", seat: 3 }, { id: 31, t: "bust", seat: 3 }, { id: 32, t: "reveal", seat: 3 }] }));
    expect(b.get().said).toMatchObject({ seat: 3, line: "bust" });
    expect(time.pending()).toBe(1);
    time.pass(HOLD_MS);
    expect(b.get()).toBe(QUIET);
    expect(time.pending()).toBe(0);
  });

  it("says nothing about people's moves, nor about a second card", () => {
    for (let salt = 0; salt < 50; salt++) {
      const b = new Banter({ say: true, salt, ...clock() });
      b.feed(table());
      b.feed(table({ seats: withSeat(0, { cards: 3, status: "bust" }), events: [{ id: 5, t: "hit", seat: 0 }, { id: 6, t: "bust", seat: 0 }] }));
      b.feed(table({ seats: withSeat(1, { cards: 2 }), events: [{ id: 7, t: "hit", seat: 1 }] }));
      expect(b.get().said).toBeNull();
    }
  });

  it("perskie oczko: everyone stares, and one says so once it is off the screen", () => {
    const time = clock();
    const b = new Banter({ say: true, salt: 8, ...time });
    b.feed(table());
    const seats = withSeat(2, { persian: true, status: "stood", cards: 2 });
    b.feed(table({ seats, events: [{ id: 5, t: "hit", seat: 2 }, { id: 6, t: "persian", seat: 2 }] }));
    expect(b.get()).toEqual({ said: null, persian: 2 });
    expect(seats.filter((x) => x.bot).map((x) => faceOf(x, b.get()))).toEqual(["wow", "win", "wow"]);
    time.pass(5000); // however long it stays up
    expect(b.get().persian).toBe(2);
    b.persianShown();
    expect(b.get().said?.line).toBe("wow");
    expect(b.get().said?.seat).not.toBe(2);
    time.pass(HOLD_MS);
    expect(b.get()).toBe(QUIET);
  });

  it("switched off: only the faces; 'Pokaż wynik': quiet until the next round", () => {
    const time = clock();
    const off = new Banter({ say: false, salt: 8, ...time });
    off.feed(table({ phase: "dealing", roundNo: 1 }));
    off.feed(table({ roundNo: 1, seats: withSeat(1, { persian: true }), events: [{ id: 6, t: "persian", seat: 1 }] }));
    expect(off.get()).toEqual({ said: null, persian: 1 });
    off.persianShown();
    expect(off.get()).toEqual({ said: null, persian: 1 });
    time.pass(HOLD_MS);
    expect(off.get()).toBe(QUIET);

    const b = new Banter({ say: true, salt: 8, ...clock() });
    const fura = (id: number, roundNo: number) => table({ roundNo, seats: withSeat(1, { status: "bust", cards: 3 }), events: [{ id, t: "bust", seat: 1 }] });
    b.feed(table());
    b.mute();
    b.feed(fura(5, 2));
    expect(b.get().said).toBeNull();
    b.feed(fura(9, 3));
    expect(b.get().said?.line).toBe("bust");
    b.dispose();
  });
});

describe("the last word", () => {
  const end = (points: number[], more: Partial<GameSnapshot> = {}) =>
    ({
      phase: "roundEnd",
      roundNo: 4,
      me: 0,
      winner: null,
      scores: [3, 1, 4, 2],
      seats: [0, 1, 2, 3].map((n) => ({ seat: n, persona: n ? "ola" : null })),
      result: { points, values: points.map((_, n) => ({ seat: n, bust: n === 3 })) },
      ...more,
    }) as unknown as GameSnapshot;

  it("belongs to a rival who scored, or to one who congratulates", () => {
    for (let salt = 0; salt < 20; salt++) {
      expect(lastWord(end([0, 1, 0, 0]), salt)).toEqual({ seat: 1, line: "win" });
      expect(lastWord(end([1, 0, 1, 0]), salt)).toEqual({ seat: 2, line: "win" });
      const kind = lastWord(end([1, 0, 0, 0]), salt)!;
      expect(kind.line).toBe("yours");
      expect(kind.seat).toBeGreaterThan(0);
      // The match: the winner, or the best of the rivals (on the podium).
      expect(lastWord(end([1, 0, 0, 0], { phase: "matchEnd", winner: 0 }), salt)).toEqual({ seat: 2, line: "yours" });
      expect(lastWord(end([1, 0, 0, 0], { phase: "matchEnd", winner: 2 }), salt)).toEqual({ seat: 2, line: "win" });
    }
    expect(lastWord(end([0, 0, 0, 0]), 1)).toBeNull();
    expect(lastWord(end([1, 0, 0, 0], { seats: [{ seat: 0, persona: null }] as never }), 1)).toBeNull();
    expect(lastWord(end([1, 0, 0, 0], { result: null }), 1)).toBeNull();
  });

  it("everyone's face at the end", () => {
    expect([0, 1, 2, 3].map((n) => endFace(end([1, 0, 0, 0]), n))).toEqual(["win", "calm", "calm", "bust"]);
    expect([0, 1, 2, 3].map((n) => endFace(end([1, 0, 0, 0], { phase: "matchEnd", winner: 2 }), n))).toEqual(["calm", "calm", "win", "calm"]);
  });
});

describe("the words", () => {
  /** Past tense that shows the speaker's or the listener's gender. */
  const GENDERED: Partial<Record<(typeof LANGS)[number], RegExp>> = {
    pl: /(?:łem|łam|łeś|łaś)(?!\p{L})/u,
    cs: /(?<!\p{L})(?:jsem|jsi)(?!\p{L})/u,
    sk: /(?<!\p{L})(?:som|si)(?!\p{L}) \p{L}+(?:l|la)(?!\p{L})/u,
    uk: /(?:ав|ила|ів|ала)(?!\p{L})/u,
    ru: /(?<!бал|Ме|Сканда)(?:л|ла)(?!\p{L})/u,
    sh: /(?<!\p{L})(?:sam|jesam|jesi)(?!\p{L})/u,
  };

  it.each(LANGS.map((l) => [l]))("fit a bubble and carry no gender (%s)", (lang) => {
    for (const p of PERSONAS) {
      const says = DICTIONARIES[lang].personas[p.id].says;
      expect(Object.keys(says)).toEqual([...LINES]);
      const all = Object.values(says);
      expect(new Set(all).size).toBe(LINES.length);
      for (const t of all) {
        expect(t.length).toBeGreaterThan(2);
        expect([t, t.length <= 36]).toEqual([t, true]);
        expect(t).toMatch(/[.!?…]$/);
        if (GENDERED[lang]) expect(t).not.toMatch(GENDERED[lang]!);
      }
    }
  });
});
