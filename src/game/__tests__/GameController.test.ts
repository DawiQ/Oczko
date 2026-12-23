import { threshold } from "../../ai/policies";
import { rankOf, type Card } from "../../engine/cards";
import { newMatch } from "../../engine/match";
import { makeRng } from "../../engine/rng";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { GameController, type ControllerDeps, type Decide, type RoundEndInfo, type SavedGame } from "../GameController";
import { INSTANT } from "../pace";
import { localizeSetup, makeSetup, type GameMode } from "../setup";
import { buildRecord, replayMatches } from "../../history/record";
import { DICTIONARIES } from "../../i18n";
import { isResumable } from "../../storage/save";
import { emptyStats, recordMatch } from "../../storage/stats";
import { headline } from "../../table/texts";
import type { GameSnapshot } from "../TableGame";

/** Bots decide at once by a plain threshold (the evaluator is mocked away). */
const decide: Decide = async (_spec, view, rng) => threshold(17)(view, rng);

function controller(rules: Rules, mode: GameMode = "match", extra: Partial<ControllerDeps> = {}, seats = 4, seed = 42) {
  const saves: SavedGame[] = [];
  const rounds: RoundEndInfo[] = [];
  const matches: RoundEndInfo[] = [];
  const setup = makeSetup(rules, ["ola", "marek", "hela", "kuba", "witek"].slice(0, seats - 1) as never, mode, seed);
  const deps: ControllerDeps = {
    sleep: () => Promise.resolve(),
    pace: INSTANT,
    decide,
    onSave: (s) => saves.push(s),
    onRoundEnd: (i) => rounds.push(i),
    onMatchEnd: (i) => matches.push(i),
    ...extra,
  };
  return { game: new GameController(setup, deps), saves, rounds, matches, deps, setup };
}

/** The person plays to 16 and stands; returns every snapshot seen. */
async function playMatch(game: GameController, maxRounds = 500, onSnap?: (s: GameSnapshot) => void): Promise<GameSnapshot> {
  let rng = makeRng(7);
  game.subscribe(() => onSnap?.(game.getSnapshot()));
  for (let i = 0; i < 10000; i++) {
    await game.idle();
    const s = game.getSnapshot();
    onSnap?.(s);
    if (s.phase === "matchEnd") return s;
    if (s.phase === "roundEnd") {
      if (s.roundNo >= maxRounds) return s;
      expect(game.nextRound()).toBeNull();
    } else if (s.phase === "myTurn") {
      const d = threshold(16)(s.view, rng);
      rng = d.rng;
      expect(d.action === "hit" ? game.hit() : game.stand()).toBeNull();
    } else throw new Error(`stuck in ${s.phase}`);
  }
  throw new Error("no end");
}

jest.setTimeout(60000);

describe("GameController", () => {
  it.each([
    ["family", DEFAULT_RULES],
    ["bank", PRESETS.bank],
  ] as const)("plays a whole %s match", async (_n, rules) => {
    const { game, rounds, matches, saves } = controller({ ...rules, target: 5 });
    const end = await playMatch(game);
    expect(end.winner).not.toBeNull();
    expect(end.scores[end.winner!]).toBeGreaterThanOrEqual(5);
    expect(rounds).toHaveLength(end.roundNo);
    expect(matches).toHaveLength(1);
    expect(saves.length).toBeGreaterThan(end.roundNo);
    expect(end.canRematch).toBe(true);
    expect(end.seats.every((s) => s.hand !== undefined)).toBe(true);
  });

  it("never shows another seat's face-down cards", async () => {
    const rules: Rules = { ...DEFAULT_RULES, target: 4, bustRevealed: false };
    const { game } = controller(rules, "match", {}, 5);
    let checked = 0;
    await playMatch(game, 500, (s) => {
      checked++;
      for (const seat of s.seats) {
        if (seat.seat === s.me || s.phase === "roundEnd" || s.phase === "matchEnd") continue;
        if (seat.hand) expect(s.phase === "showdown" || s.lastEvents.some((e) => e.event.t === "reveal")).toBe(true);
        if (s.phase !== "showdown") expect(seat.hand).toBeUndefined(); // no shown furas with bustRevealed off
        if (!seat.hand) expect(seat.status).not.toBe("bust");
      }
      for (const { event } of s.lastEvents) if (event.t === "hit" && event.seat !== s.me) expect(event.card).toBeUndefined();
      expect(JSON.stringify(s)).not.toMatch(/"(stock|seed|seedBase)"/);
    });
    expect(checked).toBeGreaterThan(50);
  });

  it("shows the hands one by one, then the result", async () => {
    const { game } = controller({ ...DEFAULT_RULES, target: 1 });
    const reveals: number[] = [];
    let resultAfter = -1;
    game.subscribe(() => {
      const s = game.getSnapshot();
      const last = s.lastEvents[s.lastEvents.length - 1];
      if (!last) return;
      if (last.event.t === "reveal" && !reveals.includes(last.id)) reveals.push(last.id);
      if (last.event.t === "result") resultAfter = reveals.length;
    });
    await playMatch(game, 1);
    expect(reveals.length).toBeGreaterThanOrEqual(1);
    expect(resultAfter).toBe(reveals.length);
  });

  it("save → load → continue gives the same match", async () => {
    const a = controller({ ...PRESETS.bank, target: 4 });
    const endA = await playMatch(a.game);
    // Resume from a save in the middle of the match (on the person's turn or between rounds).
    const mid = a.saves[Math.floor(a.saves.length / 2)];
    const json: SavedGame = JSON.parse(JSON.stringify(mid));
    const b = new GameController(json.setup, a.deps, json);
    // The person's decisions after the save follow the same rule (stand on 16+); the rng of the
    // human rule is not used by threshold, so replaying from the middle is deterministic.
    const endB = await playMatch(b);
    expect(endB.scores).toEqual(endA.scores);
    expect(endB.winner).toBe(endA.winner);
    expect(endB.roundNo).toBe(endA.roundNo);
  });

  it("rematch: the same table, new cards, no points", async () => {
    const { game } = controller({ ...DEFAULT_RULES, target: 2 });
    const end = await playMatch(game);
    const before = game.saved().match.round;
    expect(game.rematch()).toBeNull();
    await game.idle();
    const s = game.getSnapshot();
    expect(s.scores.every((x) => x === 0)).toBe(true);
    expect(s.roundNo).toBe(1);
    expect(game.saved().match.round.hands).not.toEqual(before.hands);
    expect(s.seats.map((x) => x.name)).toEqual(end.seats.map((x) => x.name));
  });

  it("training: this round again — the same cards, no points, no statistics", async () => {
    const { game, rounds } = controller({ ...DEFAULT_RULES, target: 10 }, "training");
    const start = game.saved().match;
    const firstHand: Card[] = start.round.hands[0].slice();
    let s = await playMatch(game, 1);
    expect(s.phase).toBe("roundEnd");
    expect(s.canReplay).toBe(true);
    expect(rounds).toHaveLength(0);
    expect(game.replayRound()).toBeNull();
    await game.idle();
    s = game.getSnapshot();
    expect(s.roundNo).toBe(1);
    expect(s.scores).toEqual(start.scores);
    expect(game.saved().match.round.hands[0]).toEqual(firstHand);
    expect(game.saved().roundStart.round.stock).toEqual(start.round.stock); // the same deck order
  });

  it("'Pokaż wynik' finishes the round while the bank thinks", async () => {
    // Pauses never end on their own: only skipping can finish the round.
    const forever = () => new Promise<void>(() => {});
    const base = controller({ ...PRESETS.bank, target: 10 });
    base.game.dispose();
    // Seat 3 is the bank and deals: the person (seat 0) moves first.
    const setup = { ...base.setup, first: 3 };
    const game = new GameController(setup, { ...base.deps, sleep: forever, pace: { botDelayMs: 800, fastDelayMs: 250, dealDelayMs: 0, revealDelayMs: 400, persianDelayMs: 0 } });
    await game.idle(); // the deal
    expect(game.getSnapshot().phase).toBe("myTurn");
    expect(game.getSnapshot().canSkip).toBe(false);
    expect(game.skipToEnd()).toBe("nothing-to-skip");
    expect(game.stand()).toBeNull();
    const s = game.getSnapshot();
    expect(s.phase).toBe("othersTurn");
    expect(s.seats.some((x) => x.thinking)).toBe(true);
    expect(s.canSkip).toBe(true);
    expect(game.skipToEnd()).toBeNull();
    await game.idle();
    expect(game.getSnapshot().phase).toMatch(/roundEnd|matchEnd/);
    expect(game.getSnapshot().seats.every((x) => !x.thinking)).toBe(true);
  });

  it("refuses moves at the wrong time", async () => {
    const { game } = controller({ ...DEFAULT_RULES, target: 10 });
    await game.idle();
    const s = game.getSnapshot();
    expect(s.phase).toBe("myTurn"); // seat 0 moves first or the bots finished before it
    expect(game.nextRound()).toBe("round-not-over");
    expect(game.replayRound()).toBe("not-training");
    expect(game.rematch()).toBe("round-not-over");
    expect(game.skipToEnd()).toBe("nothing-to-skip");
    game.dispose();
    expect(game.hit()).toBe("disposed");
  });
});

describe("leaving during the showdown", () => {
  const flush = () => new Promise<void>((r) => setTimeout(r, 0));
  // The hands are being shown: the reveal's wait never ends (the app is closed there).
  const hangingPace = { ...INSTANT, revealDelayMs: 5 };
  /** The reveal's wait never ends once `when` holds (the app is closed there). */
  const hanging = (when: () => boolean) => (ms: number) => (ms === 5 && when() ? new Promise<void>(() => {}) : Promise.resolve());

  /** Stands every time until the hands are being shown. */
  async function untilShowdown(game: GameController): Promise<GameSnapshot> {
    for (let i = 0; i < 5000; i++) {
      await flush();
      const s = game.getSnapshot();
      if (s.phase === "showdown") return s;
      if (s.phase === "myTurn") game.stand();
      else if (s.phase === "roundEnd") game.nextRound();
    }
    throw new Error("no showdown");
  }

  it.each([
    ["a round", false],
    ["the match's last round", true],
  ])("%s is recorded on resume", async (_n, last) => {
    const box: { game?: GameController } = {};
    const when = () => !last || box.game?.saved().match.winner != null;
    const a = controller({ ...DEFAULT_RULES, target: last ? 2 : 10 }, "match", { sleep: hanging(when), pace: hangingPace });
    box.game = a.game;
    await untilShowdown(a.game);
    a.game.dispose();
    const saved: SavedGame = JSON.parse(JSON.stringify(a.saves[a.saves.length - 1]));
    expect(saved.match.round.result).not.toBeNull();
    expect(saved.shown).toBe(false);
    const before = a.rounds.length;
    const rounds: RoundEndInfo[] = [];
    const matches: RoundEndInfo[] = [];
    const saves: SavedGame[] = [];
    const b = new GameController(saved.setup, { ...a.deps, sleep: () => Promise.resolve(), onRoundEnd: (i) => rounds.push(i), onMatchEnd: (i) => matches.push(i), onSave: (x) => saves.push(x) }, saved);
    await b.idle();
    expect(rounds).toHaveLength(1);
    expect(rounds[0].match.roundNo).toBe(saved.match.roundNo);
    expect(matches).toHaveLength(last ? 1 : 0);
    expect(saves[saves.length - 1].shown).toBe(true);
    expect(before + rounds.length).toBe(saved.match.roundNo);
  });
});

describe("a Wi‑Fi guest's table", () => {
  it("sees the host's hand once the hands are shown", async () => {
    const base = makeSetup({ ...DEFAULT_RULES, target: 10 }, ["ola", "marek"], "match", 5);
    const setup = { ...base, seats: base.seats.map((x, i) => (i === 1 ? { kind: "remote" as const, name: "Gość" } : x)) };
    const game = new GameController(setup, { sleep: () => Promise.resolve(), pace: INSTANT, decide });
    for (let i = 0; i < 50; i++) {
      await game.idle();
      const s = game.getSnapshot();
      if (s.phase === "roundEnd" || s.phase === "matchEnd") break;
      if (s.phase === "myTurn") game.stand();
      else if (game.saved().match.round.turn === 1) game.act(1, "stand");
    }
    const host = game.getSnapshot();
    expect(host.phase).toMatch(/roundEnd|matchEnd/);
    const guest = game.snapshotFor(1);
    expect(guest.seats[0].hand).toEqual(host.view.myHand);
    expect(guest.view.others.find((o) => o.seat === 0)?.hand).toEqual(host.view.myHand);
  });
});

describe("with the real bots", () => {
  it("plays a round against Profesor and Hrabia (chunked evaluator)", async () => {
    const setup = makeSetup({ ...DEFAULT_RULES, target: 1 }, ["profesor", "hrabia"], "single", 3);
    const game = new GameController(setup, { sleep: () => Promise.resolve(), pace: INSTANT });
    const end = await playMatch(game, 3);
    expect(["roundEnd", "matchEnd"]).toContain(end.phase);
    expect(end.result).not.toBeNull();
  });
});

describe("names in the language in use", () => {
  it("a local table's person and characters follow the dictionary; a Wi‑Fi table keeps its names", () => {
    const setup = makeSetup(DEFAULT_RULES, ["ola", "ola", "hrabia"], "match", 1);
    expect(setup.seats.map((x) => x.name)).toEqual(["Ty", "Ola", "Ola II", "Hrabia"]);
    expect(localizeSetup(setup, DICTIONARIES.en).seats.map((x) => x.name)).toEqual(["You", "Ollie", "Ollie II", "The Count"]);
    expect(localizeSetup(setup, DICTIONARIES.pl)).toBe(setup);
    const lan = { ...setup, seats: setup.seats.map((x, i) => (i === 1 ? { kind: "remote" as const, name: "Kasia" } : x)) };
    expect(localizeSetup(lan, DICTIONARIES.en)).toBe(lan);
  });
});

describe("one round (\"1 runda\")", () => {
  it.each([
    ["family", DEFAULT_RULES],
    ["bank", PRESETS.bank],
  ] as const)("%s: over after exactly one round, a tie at the top is a draw", async (_n, rules) => {
    let draws = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const { game, matches, saves } = controller(rules, "single", {}, 4, seed);
      const end = await playMatch(game);
      expect(end.phase).toBe("matchEnd");
      expect(end.roundNo).toBe(1);
      expect(game.nextRound()).toBe("match-over");
      expect(end.canRematch).toBe(true);
      expect(matches).toHaveLength(1);
      expect(isResumable(saves[saves.length - 1])).toBe(false); // nothing left to resume
      if (end.winner === null) {
        draws++;
        const st = emptyStats();
        expect(recordMatch(st, matches[0].match, 0, ["ola"])).toBe(st); // nobody's match
        expect(replayMatches(buildRecord(matches[0], 1))).toBe(true);
        expect(headline(end).title).not.toBe("");
      }
      game.dispose();
    }
    expect(draws).toBeGreaterThan(0);
  });

  it("a saved game from before (already in extra rounds) ends with its round", async () => {
    const { deps, setup } = controller(DEFAULT_RULES, "single");
    let m = newMatch({ ...DEFAULT_RULES, target: 1 }, 4, setup.seed, 0);
    m = { ...m, roundNo: 3, scores: [1, 1, 0, 0] };
    const saved: SavedGame = { v: 1, setup, match: m, roundStart: m, decisions: [], botRng: 1, engineVersion: 1, shown: false };
    const end = await playMatch(new GameController(setup, deps, saved));
    expect(end.phase).toBe("matchEnd");
    expect(end.roundNo).toBe(3);
  });
});

describe("a hidden fura (\"Furę widać od razu\" off)", () => {
  const rules: Rules = { ...DEFAULT_RULES, bustRevealed: false };

  /** What each step at the table looks like to `viewer`: the events of a seat that came together. */
  async function steps(seed: number, viewer: number) {
    const base = makeSetup(rules, ["ola", "marek", "hela"], "match", seed);
    const setup = { ...base, first: 3, seats: base.seats.map((x, i) => (i === 3 ? { kind: "remote" as const, name: "Gość" } : x)) };
    const pauses: number[] = [];
    const game = new GameController(setup, { sleep: async (ms) => void pauses.push(ms), pace: { ...INSTANT, botDelayMs: 7, fastDelayMs: 7 }, decide });
    const seen = new Map<number, string[]>();
    let last = 0;
    game.subscribe(() => {
      const s = game.snapshotFor(viewer);
      const fresh = s.lastEvents.filter((e) => e.id > last);
      if (fresh.length) last = fresh[fresh.length - 1].id;
      if (s.phase === "showdown" || s.phase === "roundEnd") return;
      for (const seat of [1, 2]) {
        const mine = fresh.filter(({ event }) => "seat" in event && event.seat === seat && event.t !== "deal").map((e) => e.event.t);
        if (mine.length) seen.set(seat, [...(seen.get(seat) ?? []), mine.join("+")]);
        if (s.seats[seat].status === "bust") throw new Error("a hidden fura shown");
      }
    });
    await game.idle();
    if (game.getSnapshot().phase === "myTurn") game.stand();
    await game.idle();
    const status = game.saved().match.round.status.slice();
    game.dispose();
    return { seen, status };
  }

  it("looks exactly like \"Starczy\": the card first, the word after a pause of its own", async () => {
    let busts = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { seen, status } = await steps(seed, 0);
      for (const seat of [1, 2]) {
        const s = seen.get(seat) ?? [];
        if (status[seat] === "bust") busts++;
        expect(s.every((x) => x === "hit" || x === "stand")).toBe(true); // never "hit+stand"
        if (status[seat] === "bust" || status[seat] === "stood") expect(s[s.length - 1]).toBe("stand");
      }
    }
    expect(busts).toBeGreaterThan(10);
  });

  it("the next person is not on the move until it is over; the owner knows at once", async () => {
    for (let seed = 1; seed < 400; seed++) {
      const base = makeSetup(rules, ["ola"], "match", seed);
      const setup = { ...base, first: 0, seats: [base.seats[0], { kind: "remote" as const, name: "Gość" }] };
      let release = () => {};
      const game = new GameController(setup, { sleep: () => new Promise<void>((r) => (release = r)), pace: { ...INSTANT, botDelayMs: 5, fastDelayMs: 5 }, decide });
      await game.idle();
      // The guest draws until over 21.
      while (game.saved().match.round.turn === 1) expect(game.act(1, "hit")).toBeNull();
      if (game.saved().match.round.status[1] !== "bust") {
        game.dispose();
        continue;
      }
      const mine = game.getSnapshot();
      expect(mine.phase).toBe("othersTurn");
      expect(mine.view.turn).toBe(1);
      expect(mine.view.legal).toEqual([]);
      expect(mine.seats[1].status).toBe("playing");
      expect(mine.lastEvents.map((e) => e.event.t)).toEqual(["hit"]);
      expect(game.stand()).toBe("not-your-turn");
      const theirs = game.snapshotFor(1);
      expect(theirs.seats[1].status).toBe("bust");
      expect(theirs.lastEvents.map((e) => e.event.t)).toEqual(["hit", "bust"]);
      release();
      await game.idle();
      const after = game.getSnapshot();
      expect(after.phase).toBe("myTurn");
      expect(after.seats[1].status).toBe("stood");
      expect(after.lastEvents.map((e) => e.event.t)).toEqual(["hit", "stand"]);
      game.dispose();
      return;
    }
    throw new Error("no such seed");
  });
});

describe("\"Perskie oczko!\"", () => {
  it("the bots wait until it is shown", async () => {
    for (let seed = 1; seed < 3000; seed++) {
      const setup = { ...makeSetup(DEFAULT_RULES, ["ola", "marek"], "match", seed), first: 2 };
      const m = newMatch(DEFAULT_RULES, 3, seed, 2);
      if (rankOf(m.round.hands[0][0]) !== 14 || rankOf(m.round.stock[0]) !== 14) continue;
      const pauses: number[] = [];
      const game = new GameController(setup, { sleep: async (ms) => void pauses.push(ms), pace: { ...INSTANT, fastDelayMs: 5, persianDelayMs: 2200 }, decide });
      await game.idle();
      pauses.length = 0;
      expect(game.hit()).toBeNull();
      await game.idle();
      expect(pauses.slice(0, 2)).toEqual([2200, 5]); // shown first, then the next seat thinks
      expect(pauses.filter((x) => x === 2200)).toHaveLength(1);
      game.dispose();
      return;
    }
    throw new Error("no such seed");
  });
});
