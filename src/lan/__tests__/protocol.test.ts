// The Wi‑Fi table on an in-memory network: a host and three guests play a
// whole match; nobody ever gets another seat's face-down cards; a guest drops
// out (a bot plays for them) and comes back; the result equals a local replay
// of the same decisions.
import Zeroconf from "react-native-zeroconf";

import { threshold } from "../../ai/policies";
import { withPreset } from "../../engine/presets";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { ENGINE_VERSION } from "../../engine/version";
import { GameController } from "../../game/GameController";
import { INSTANT } from "../../game/pace";
import type { GameSetup } from "../../game/setup";
import type { GameSnapshot } from "../../game/TableGame";
import { replayMatches, type HistoryRecord } from "../../history/record";
import { parseJoinLink, parseTableCode, joinLink, tableCode } from "../code";
import { adToTxt, advertise, txtToAd } from "../discovery";
import { LanGuest } from "../guest";
import { LanHost } from "../host";
import { cleanName, encode, FREE_LAN_SEATS, LineReader, parseGuestMsg, parseHostMsg, PROTOCOL_VERSION } from "../protocol";
import { Utf8Stream } from "../utf8";
import { MemoryNet } from "../transport";

jest.setTimeout(60000);

const flush = async (n = 20) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0));
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Waits for something to happen, however busy the machine is (at most 10 s). */
const until = async (done: () => boolean) => {
  for (let i = 0; i < 1000 && !done(); i++) await wait(10);
};

/** Closed after each test, also a failed one: their timers would keep Jest running. */
const open: (() => void)[] = [];
afterEach(() => open.splice(0).forEach((close) => close()));

function makeHost(net: MemoryNet, rules: Rules, extra: Partial<ConstructorParameters<typeof LanHost>[0]> = {}) {
  const host = new LanHost({
    name: "Ola",
    table: { name: "Stół Oli", rules, mode: "match" },
    server: net.server(),
    deps: { sleep: () => Promise.resolve(), pace: INSTANT, decide: async (_s, v, r) => threshold(17)(v, r) },
    checkEveryMs: 1_000_000,
    moveMs: 1_000_000,
    awayMs: 40,
    seed: () => 4242,
    maxSeats: 8,
    ...extra,
  });
  open.push(() => host.close());
  return host;
}

function makeGuest(net: MemoryNet, port: number, name: string, retryMs = 5) {
  const guest = new LanGuest({ dial: net.dialer(), host: "192.168.1.2", port, name, retryMs, pingEveryMs: 1_000_000 });
  open.push(() => guest.leave());
  return guest;
}

/** Nothing in a guest's snapshot reveals another seat's face-down cards. */
function checkHidden(s: GameSnapshot): void {
  const open = s.phase === "showdown" || s.phase === "roundEnd" || s.phase === "matchEnd";
  for (const seat of s.seats) {
    if (seat.seat === s.me || !seat.hand) continue;
    // Shown before the end only as an announced fura (bustRevealed).
    expect(open || seat.status === "bust").toBe(true);
  }
  for (const { event } of s.lastEvents) if (event.t === "hit" && event.seat !== s.me) expect(event.card).toBeUndefined();
  for (const o of s.view.others) if (o.hand) expect(s.seats[o.seat].hand).toEqual(o.hand);
  expect(JSON.stringify(s)).not.toMatch(/"(stock|seed|seedBase|hands)"/);
}

describe("Wi‑Fi table", () => {
  it.each([
    ["family", { ...DEFAULT_RULES, target: 4 }],
    ["bank", { ...PRESETS.bank, target: 3 }],
  ] as const)("host + 3 guests play a %s match; drop-out and return; same as a local replay", async (_n, rules) => {
    const net = new MemoryNet();
    // Hela is away for good after 300 ms and tries again after 1.5 s: far
    // enough apart for a busy machine.
    const host = makeHost(net, rules, { awayMs: 300 });
    const port = await host.open();
    host.addSeat();
    host.addSeat();
    const guests = [makeGuest(net, port, "Kuba"), makeGuest(net, port, "Hela", 1500), makeGuest(net, port, "Witek")];
    const seen: GameSnapshot[] = [];
    for (const g of guests) {
      g.subscribe(() => g.snapshot && seen.push(g.snapshot));
      await g.connect();
    }
    await flush();
    expect(host.state.slots.map((s) => s.kind)).toEqual(["host", "guest", "guest", "guest"]);
    expect(guests[0].state.phase).toBe("lobby");
    expect(host.start()).toBe(true);
    await flush();
    expect(guests.every((g) => g.state.phase === "playing")).toBe(true);

    const ctrl = host.controller!;
    let dropped = false;
    let back = false;
    for (let step = 0; step < 5000; step++) {
      await ctrl.idle();
      await flush(3);
      const hs = ctrl.getSnapshot();
      if (hs.phase === "matchEnd") break;
      if (hs.phase === "roundEnd") {
        // After the first round: Hela's Wi‑Fi drops; a bot takes over; she comes back.
        if (!dropped) {
          dropped = true;
          guests[1].dropLink();
          await flush();
          expect(host.state.away.map((a) => a.name)).toEqual(["Hela"]);
          await until(() => ctrl.getSetup().seats[2].kind === "bot");
          expect(ctrl.getSetup().seats[2].kind).toBe("bot");
          expect(host.lan!.presence[2]).toBe("away");
        } else if (!back) {
          await until(() => !guests[1].state.offline); // her retry reconnects with the token
          await flush();
          back = true;
          expect(ctrl.getSetup().seats[2].kind).toBe("remote");
          expect(guests[1].state.offline).toBe(false);
        }
        expect(ctrl.nextRound()).toBeNull();
        continue;
      }
      if (hs.phase === "myTurn") {
        expect((hs.view.myValue.total < 16 ? ctrl.hit : ctrl.stand)()).toBeNull();
        continue;
      }
      let moved = false;
      for (const g of guests) {
        const s = g.snapshot;
        if (s?.phase === "myTurn" && s.view.turn === s.me) {
          expect(s.view.myValue.total < 17 ? g.game.hit() : g.game.stand()).toBeNull();
          moved = true;
          break;
        }
      }
      if (!moved) await flush(5);
    }
    const end = ctrl.getSnapshot();
    expect(end.phase).toBe("matchEnd");
    expect(back).toBe(true);
    await flush();
    // Every guest ends on the same scores as the host.
    for (const g of guests) expect(g.snapshot!.scores).toEqual(end.scores);
    // Nobody saw a face-down card of someone else.
    expect(seen.length).toBeGreaterThan(30);
    for (const s of seen) checkHidden(s);
    // The same decisions replayed locally give the same match.
    const saved = ctrl.saved();
    const rec: HistoryRecord = {
      v: 1,
      engineVersion: ENGINE_VERSION,
      id: "lan",
      date: 0,
      setup: saved.setup,
      me: 0,
      decisions: saved.decisions,
      scores: saved.match.scores,
      winner: saved.match.winner,
      rounds: saved.match.roundNo,
    };
    expect(replayMatches(rec)).toBe(true);
    host.close();
    await flush();
    expect(guests[0].state.phase).toBe("closed");
  });

  it("refuses a guest when the table is full, started, or another version", async () => {
    const net = new MemoryNet();
    const host = makeHost(net, DEFAULT_RULES);
    const port = await host.open();
    const a = makeGuest(net, port, "Kuba");
    await a.connect();
    const b = makeGuest(net, port, "Hela");
    await b.connect();
    await flush();
    expect(b.state.refused).toBe("full");
    host.addSeat();
    host.setBot(2, "hrabia");
    host.start();
    const c = makeGuest(net, port, "Witek");
    await c.connect();
    await flush();
    expect(c.state.refused).toBe("started");
    // A wrong version is refused before anything else.
    const conn = await net.dialer()("x", port);
    const got: string[] = [];
    conn.onData((d) => got.push(d));
    conn.send(encode({ t: "hello", v: PROTOCOL_VERSION + 1, name: "X" }));
    await flush();
    expect(got.join("")).toContain('"reason":"version"');
    host.close();
  });

  it("says 'Starczy' for a guest who does not move in time", async () => {
    const net = new MemoryNet();
    const host = makeHost(net, { ...DEFAULT_RULES, target: 9 }, { moveMs: 30, seed: () => 7 });
    const port = await host.open();
    const g = makeGuest(net, port, "Kuba");
    await g.connect();
    await flush();
    host.start();
    const ctrl = host.controller!;
    for (let i = 0; i < 50; i++) {
      await ctrl.idle();
      await flush(3);
      const s = ctrl.getSnapshot();
      if (s.phase === "myTurn") ctrl.stand();
      else if (s.phase === "roundEnd" || s.phase === "matchEnd") break;
      else await wait(40); // the guest never moves
    }
    expect(["roundEnd", "matchEnd"]).toContain(ctrl.getSnapshot().phase);
    const guestSeat = ctrl.getSetup().seats.findIndex((s) => s.kind === "remote");
    expect(ctrl.saved().decisions.some((d) => d.seat === guestSeat && d.action === "stand")).toBe(true);
    host.close();
  });
});

describe("Wi‑Fi table — edges", () => {
  /** The host stands at once, the guest too; plays until the match ends. */
  async function playOut(host: LanHost, g: LanGuest): Promise<GameSnapshot> {
    const ctrl = host.controller!;
    for (let i = 0; i < 2000; i++) {
      await ctrl.idle();
      await flush(3);
      const s = ctrl.getSnapshot();
      if (s.phase === "matchEnd") return s;
      if (s.phase === "roundEnd") ctrl.nextRound();
      else if (s.phase === "myTurn") ctrl.stand();
      else if (g.snapshot?.phase === "myTurn") g.game.stand();
      else await flush(5);
    }
    throw new Error("no end");
  }

  it("the guest records every round, also after the host's rematch, and sees the host's hand", async () => {
    const net = new MemoryNet();
    const host = makeHost(net, { ...DEFAULT_RULES, target: 1 }, { seed: () => 11 });
    const port = await host.open();
    const rounds: number[] = [];
    const g = new LanGuest({ dial: net.dialer(), host: "h", port, name: "Kuba", retryMs: 5, pingEveryMs: 1_000_000, onRoundEnd: (s) => rounds.push(s.roundNo) });
    await g.connect();
    await flush();
    host.start();
    const first = await playOut(host, g);
    await flush();
    const hostSeat = host.controller!.me;
    expect(g.snapshot!.seats[hostSeat].hand).toEqual(first.view.myHand);
    expect(host.controller!.rematch()).toBeNull();
    const second = await playOut(host, g);
    await flush();
    expect(rounds).toHaveLength(first.roundNo + second.roundNo);
    host.close();
  });

  it("drops a link that never says hello, and lets a guest react once a second", async () => {
    const net = new MemoryNet();
    // A clock of its own: on a slow machine real time would also silence the guest.
    let clock = 0;
    const host = makeHost(net, DEFAULT_RULES, { checkEveryMs: 10, silentMs: 30, now: () => clock });
    const port = await host.open();
    const stranger = await net.dialer()("x", port);
    let closed = false;
    stranger.onClose(() => (closed = true));
    const g = makeGuest(net, port, "Kuba");
    await g.connect();
    await flush();
    host.start();
    await flush();
    g.react("bravo");
    g.react("oops");
    await flush();
    expect(host.lan!.reaction).toMatchObject({ id: "bravo" });
    clock = 100;
    await wait(80);
    expect(closed).toBe(true);
    host.close();
  });
});

describe("seats and the deck", () => {
  it.each([
    [24, 5],
    [32, 7],
    [36, 8],
    [52, 8],
  ] as const)("a deck of %i: at most %i seats, and the deal works", async (deck, max) => {
    const host = makeHost(new MemoryNet(), { ...DEFAULT_RULES, deck });
    await host.open();
    expect(host.state.maxSeats).toBe(max);
    for (let i = 0; i < 10; i++) host.addSeat();
    expect(host.state.slots).toHaveLength(max);
    for (let i = 1; i < max; i++) host.setBot(i, "ola");
    expect(host.start()).toBe(true);
    expect(host.controller!.getSnapshot().seats).toHaveLength(max);
    host.close();
  });

  it("without Oczko Pro four seats, whatever the deck", async () => {
    const host = makeHost(new MemoryNet(), DEFAULT_RULES, { maxSeats: FREE_LAN_SEATS });
    expect(host.state.maxSeats).toBe(4);
  });
});

describe("a guest checks what the host sends", () => {
  const lan = { presence: ["online", "here"], reaction: null, moveDeadline: null };
  const parse = (snap: unknown) => parseHostMsg(JSON.stringify({ t: "state", snap, lan }));

  async function snaps(rules: Rules): Promise<GameSnapshot[]> {
    const setup: GameSetup = { v: 1, rules, seats: [{ kind: "human", name: "A" }, { kind: "remote", name: "B" }], seed: 3, mode: "match", first: 0 };
    const g = new GameController(setup, { sleep: () => Promise.resolve(), pace: INSTANT });
    const out: GameSnapshot[] = [];
    g.subscribe(() => out.push(g.snapshotFor(1)));
    for (let i = 0; i < 500; i++) {
      await g.idle();
      const s = g.getSnapshot();
      if (s.phase === "matchEnd") break;
      if (s.phase === "roundEnd") g.nextRound();
      else {
        const turn = g.saved().match.round.turn!;
        g.act(turn, s.view.legal.length === 1 ? s.view.legal[0] : g.snapshotFor(turn).view.myValue.total < 16 ? "hit" : "stand");
      }
    }
    g.dispose();
    return out;
  }

  it.each([
    ["family", { ...DEFAULT_RULES, target: 3 }],
    ["bank", { ...PRESETS.bank, target: 3 }],
    ["pontoon", { ...withPreset(DEFAULT_RULES, "pontoon"), target: 3 }],
  ] as const)("takes every snapshot of a real %s match", async (_n, rules) => {
    const all = await snaps(rules);
    expect(new Set(all.map((s) => s.phase)).size).toBeGreaterThanOrEqual(5);
    for (const s of all) expect(parse(s)).not.toBeNull();
  });

  it("refuses anything the table could not draw", async () => {
    const all = await snaps({ ...DEFAULT_RULES, target: 2 });
    const s = all.find((x) => x.phase === "myTurn")!;
    const end = all.find((x) => x.phase === "roundEnd" || x.phase === "matchEnd")!;
    const bad: unknown[] = [
      { ...s, me: 99 },
      { ...s, me: -1 },
      { ...s, winner: 5 },
      { ...s, lastEvents: [null] },
      { ...s, lastEvents: [{ id: 1, event: { t: "persian", seat: 9 } }] },
      { ...s, lastEvents: [{ id: 1, event: { t: "result", result: {} } }] },
      { ...s, view: { ...s.view, others: [null] } },
      { ...s, view: { ...s.view, turn: 7 } },
      { ...s, view: { ...s.view, bank: 0 } },
      { ...s, view: { ...s.view, myValue: {} } },
      { ...s, seats: [s.seats[1], s.seats[0]] },
      { ...s, seats: s.seats.map((x) => ({ ...x, cards: 1e9 })) },
      { ...s, seats: s.seats.map((x) => ({ ...x, persona: "nobody" })) },
      { ...s, scores: ["1", 2] },
      { ...end, result: null },
      { ...end, result: { ...end.result, values: [] } },
    ];
    bad.forEach((x, i) => expect([i, parse(x)]).toEqual([i, null]));
  });
});

describe("the table on the network", () => {
  it("sends changed facts, also those changed while it was being announced", async () => {
    let done = (_: { name: string }) => {};
    const publish = jest.spyOn(Zeroconf.prototype, "publishService").mockImplementation(() => new Promise((r) => (done = r as never)));
    const updated = jest.spyOn(Zeroconf.prototype, "updateService").mockResolvedValue({} as never);
    const ad = { open: 1, seats: 2, playing: false, mode: "family" as const, target: 10 };
    const t = advertise("Stół", 47676, ad);
    t.update({ ...ad, mode: "bank" });
    expect(updated).not.toHaveBeenCalled();
    done({ name: "Stół (2)" });
    await flush();
    expect(updated).toHaveBeenLastCalledWith("Stół (2)", { txt: adToTxt({ ...ad, mode: "bank" }) });
    t.update({ ...ad, target: 5 });
    expect(updated).toHaveBeenLastCalledWith("Stół (2)", { txt: adToTxt({ ...ad, target: 5 }) });
    expect(publish).toHaveBeenCalledTimes(1);
    t.stop();
    t.update(ad);
    expect(updated).toHaveBeenCalledTimes(2);
    publish.mockRestore();
    updated.mockRestore();
  });
});

describe("protocol parsing", () => {
  it("cleans names and drops malformed messages", () => {
    expect(cleanName("  Ola​\u0007 ")).toBe("Ola");
    expect(cleanName("x".repeat(40))).toHaveLength(16);
    expect(cleanName(42)).toBe("Gość");
    expect(parseGuestMsg('{"t":"move","action":"hit"}')).toEqual({ t: "move", action: "hit" });
    expect(parseGuestMsg('{"t":"move","action":"double"}')).toBeNull();
    expect(parseGuestMsg('{"t":"react","text":"Gratulacje!!!"}')).toBeNull();
    expect(parseGuestMsg('{"t":"react","id":"Brawo"}')).toBeNull();
    expect(parseGuestMsg('{"t":"react","id":"goodGame"}')).toEqual({ t: "react", id: "goodGame" });
    expect(parseGuestMsg("not json")).toBeNull();
    expect(parseHostMsg('{"t":"state","snap":{"phase":"myTurn"},"lan":{}}')).toBeNull();
    expect(parseHostMsg('{"t":"closed","reason":"bye"}')).toBeNull();
  });

  it("splits a stream into lines and refuses huge ones", () => {
    const r = new LineReader();
    expect(r.push('{"t":"pi')).toEqual([]);
    expect(r.push('ng"}\n{"t":"ping"}\n')).toEqual(['{"t":"ping"}', '{"t":"ping"}']);
    expect(new LineReader().push("x".repeat(200_000))).toBeNull();
  });

  it("keeps a character cut between two TCP chunks whole", () => {
    const text = '{"t":"state","name":"Łucja ółż 🂡"}\n';
    const bytes = new TextEncoder().encode(text);
    for (let cut = 0; cut <= bytes.length; cut++) {
      const u = new Utf8Stream();
      expect(u.push(bytes.slice(0, cut)) + u.push(bytes.slice(cut))).toBe(text);
    }
    const one = new Utf8Stream();
    expect(Array.from(bytes, (x) => one.push(Uint8Array.of(x))).join("")).toBe(text);
    expect(new Utf8Stream().push(Uint8Array.of(0x41, 0xff, 0x42))).toBe("A\uFFFDB");
  });

  it("reads a line sent byte by byte", () => {
    const r = new LineReader();
    const line = '{"t":"ping"}';
    const got = [...line].flatMap((ch) => r.push(ch)!);
    expect(got).toEqual([]);
    expect(r.push("\n")).toEqual([line]);
  });

  it("table code, QR link and the mDNS record round-trip", () => {
    const code = tableCode("192.168.7.33", 47677)!;
    expect(code).toMatch(/^[0-9A-Z]{2} [0-9A-Z]{2}$/);
    expect(parseTableCode(code, "192.168.7.90")).toEqual({ host: "192.168.7.33", port: 47677 });
    expect(parseJoinLink(joinLink("10.0.0.5", 47676))).toMatchObject({ host: "10.0.0.5", port: 47676 });
    expect(parseJoinLink("pan://stol?h=1.2.3.4&p=1")).toBeNull();
    const ad = { open: 2, seats: 4, playing: false, mode: "bank" as const, target: 10 };
    expect(txtToAd(adToTxt(ad))).toEqual(ad);
    expect(txtToAd({ ...adToTxt(ad), v: "99" })).toBeNull();
  });
});

describe("the host's looks", () => {
  it("reach the guest only as known ids (anything else: classic)", () => {
    const table = { name: "Stół", rules: DEFAULT_RULES, mode: "match", looks: { deck: "deck.four", felt: "felt.unknown", back: 42 } };
    const msg = parseHostMsg(JSON.stringify({ t: "welcome", v: PROTOCOL_VERSION, token: "t", table }));
    expect(msg && msg.t === "welcome" ? msg.table.looks : null).toEqual({ deck: "deck.four", felt: "felt.green", back: "back.classic" });
  });
});
