import { Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { Evaluation } from "../../ai/evaluate";
import { threshold } from "../../ai/policies";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { ENGINE_VERSION } from "../../engine/version";
import { GameController, type RoundEndInfo } from "../../game/GameController";
import { INSTANT } from "../../game/pace";
import { makeSetup } from "../../game/setup";
import { memoryKV } from "../../storage/kv";
import { addRecord, exportHistory, HISTORY_KEY, HISTORY_KEY_V1, loadHistory, MAX_HISTORY, packDecisions, unpackDecisions, updateRecord } from "../../storage/history";
import { analyze, grade, GOOD_LOSS, myDecisions, RISKY_LOSS, summarize } from "../analysis";
import { buildRecord, looksLikeRecord, replay, replayMatches, type HistoryRecord } from "../record";
import { HistoryScreen } from "../HistoryScreen";
import { ReplayScreen } from "../ReplayScreen";

async function playedRecord(rules: Rules, seed = 5): Promise<HistoryRecord> {
  let end: RoundEndInfo | null = null;
  const g = new GameController(makeSetup(rules, ["ola", "witek", "kuba"], "match", seed), {
    sleep: () => Promise.resolve(),
    pace: INSTANT,
    decide: async (_s, v, r) => threshold(17)(v, r),
    onMatchEnd: (i) => (end = i),
  });
  for (let i = 0; i < 3000 && !end; i++) {
    await g.idle();
    const s = g.getSnapshot();
    if (s.phase === "roundEnd") g.nextRound();
    else if (s.phase === "myTurn") (s.view.myValue.total < 16 ? g.hit : g.stand)();
  }
  return buildRecord(end!, 1700000000000 + seed);
}

jest.setTimeout(60000);

describe("history record", () => {
  it.each([
    ["family", { ...DEFAULT_RULES, target: 4 }],
    ["bank", { ...PRESETS.bank, target: 4 }],
  ] as const)("save → read → replay gives the same match (%s)", async (_n, rules) => {
    const rec = await playedRecord(rules);
    const kv = memoryKV();
    await addRecord(kv, rec);
    const [back] = await loadHistory(kv);
    expect(back).toEqual(JSON.parse(JSON.stringify(rec)));
    expect(looksLikeRecord(back)).toBe(true);
    expect(replayMatches(back)).toBe(true);
    const frames = replay(back);
    if ("error" in frames) throw new Error(frames.error);
    expect(frames.filter((f) => f.decision === null)).toHaveLength(rec.rounds);
    expect(frames.length).toBe(rec.decisions.length + rec.rounds);
  });

  it("a record from before version 1.1 (two aces as a boolean) replays the same", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 3 });
    const old = JSON.parse(JSON.stringify(rec));
    old.setup.rules.persian = true;
    const kv = memoryKV({ [HISTORY_KEY_V1]: JSON.stringify({ v: 1, records: [old] }) });
    const [back] = await loadHistory(kv);
    expect(back.setup.rules.persian).toBe("wins");
    expect(replayMatches(back)).toBe(true);
  });

  it("checks the analysis entries", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    expect(looksLikeRecord({ ...rec, analysis: [{ index: 0, grade: "good", standWin: 0.4, hitWin: 0.3 }] })).toBe(true);
    expect(looksLikeRecord({ ...rec, analysis: [null] })).toBe(false);
    expect(looksLikeRecord({ ...rec, analysis: [{ index: 0, grade: "great", standWin: 0.4, hitWin: 0.3 }] })).toBe(false);
    expect(looksLikeRecord({ ...rec, analysis: [{ index: 0, grade: "good", standWin: 2, hitWin: 0.3 }] })).toBe(false);
  });

  it("refuses another engine version and a broken decision", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    expect(replay({ ...rec, engineVersion: ENGINE_VERSION + 1 })).toEqual({ error: "engine-version" });
    const bad = { ...rec, decisions: [{ round: 1, seat: (rec.setup.first + 2) % 4, action: "hit" as const }, ...rec.decisions] };
    expect(replay(bad)).toEqual({ error: "bad-decision" });
    expect(replayMatches({ ...rec, scores: rec.scores.map((x) => x + 1) })).toBe(false);
  });
});

describe("grading decisions", () => {
  const e = (stand: number, hit: number) => ({ winIfStand: stand, winIfHit: hit });
  it.each([
    [e(0.5, 0.3), "stand", "best"],
    [e(0.5, 0.3), "hit", "mistake"],
    [e(0.5, 0.5 - GOOD_LOSS), "hit", "good"],
    [e(0.5, 0.5 - GOOD_LOSS - 0.001), "hit", "risky"],
    [e(0.5, 0.5 - RISKY_LOSS), "hit", "risky"],
    [e(0.5, 0.5 - RISKY_LOSS - 0.001), "hit", "mistake"],
    [e(0.2, 0.6), "hit", "best"],
    [e(0.4, 0.4), "stand", "best"],
  ] as const)("%j, %s → %s", (ev, action, expected) => {
    expect(grade(ev, action).grade).toBe(expected);
  });

  it("grades every decision of mine (mocked evaluator)", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 3 });
    const frames = replay(rec);
    if ("error" in frames) throw new Error(frames.error);
    const mine = myDecisions(rec, frames);
    expect(mine).toHaveLength(rec.decisions.filter((d) => d.seat === rec.me).length);
    for (const d of mine) expect(d.view.legal).toContain(d.action);
    const fixed = async () => ({ winIfStand: 0.6, winIfHit: 0.4 }) as Evaluation;
    const a = (await analyze(rec, frames, fixed))!;
    expect(a).toHaveLength(mine.length);
    const s = summarize(a);
    expect(s.best + s.mistake).toBe(mine.length);
    expect(s.best).toBe(mine.filter((d) => d.action === "stand").length);
    expect(await analyze(rec, frames, async () => null)).toBe(mine.length ? null : []);
  });

  it("does not grade forced moves (the bank drawing to 17)", async () => {
    const rec = await playedRecord({ ...PRESETS.bank, bankTo17: true, target: 4 });
    const frames = replay(rec);
    if ("error" in frames) throw new Error(frames.error);
    const mine = myDecisions(rec, frames);
    expect(mine.every((d) => d.view.legal.length > 1)).toBe(true);
    expect(mine.length).toBeLessThan(rec.decisions.filter((d) => d.seat === rec.me).length);
  });
});

describe("history storage", () => {
  it("keeps the last 50, drops broken records, updates, exports", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const kv = memoryKV();
    for (let i = 0; i < MAX_HISTORY + 5; i++) await addRecord(kv, { ...rec, id: `r${i}`, date: rec.date + i });
    let all = await loadHistory(kv);
    expect(all).toHaveLength(MAX_HISTORY);
    expect(all[0].id).toBe(`r${MAX_HISTORY + 4}`);
    await updateRecord(kv, { ...all[0], analysis: [] });
    all = await loadHistory(kv);
    expect(all[0].analysis).toEqual([]);
    const raw = JSON.parse((await kv.get(HISTORY_KEY))!);
    raw.records[1] = { broken: true };
    await kv.set(HISTORY_KEY, JSON.stringify(raw));
    expect(await loadHistory(kv)).toHaveLength(MAX_HISTORY - 1);
    expect(JSON.parse(exportHistory(all.slice(0, 2))).records).toHaveLength(2);
  });

  it("packs the decisions (rounds without one too) and refuses anything else", () => {
    const ds = [
      { round: 1, seat: 0, action: "hit" as const },
      { round: 1, seat: 7, action: "stand" as const },
      { round: 4, seat: 2, action: "hit" as const },
    ];
    expect(packDecisions(ds)).toBe("0h7s|||2h");
    expect(unpackDecisions("0h7s|||2h")).toEqual(ds);
    expect(unpackDecisions("")).toEqual([]);
    for (const bad of ["0x", "h0", "0h7", 5, null, [{ round: 1 }]]) expect(unpackDecisions(bad)).toBeNull();
  });

  it("moves the old history over, together with the new match", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const kv = memoryKV({ [HISTORY_KEY_V1]: JSON.stringify({ v: 1, records: [{ ...rec, id: "old" }] }) });
    await addRecord(kv, { ...rec, id: "new" });
    expect((await loadHistory(kv)).map((r) => r.id)).toEqual(["new", "old"]);
    expect((await loadHistory(kv)).every(replayMatches)).toBe(true);
    expect(await kv.get(HISTORY_KEY_V1)).toBeNull();
  });

  it("goes on when the old entry is too big to read; keeps it when the new one cannot be written", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const kv = memoryKV({ [HISTORY_KEY_V1]: JSON.stringify({ v: 1, records: [{ ...rec, id: "old" }] }) });
    await addRecord({ ...kv, get: (k) => (k === HISTORY_KEY_V1 ? Promise.reject(new Error("Row too big")) : kv.get(k)) }, { ...rec, id: "new" });
    expect(JSON.parse((await kv.get(HISTORY_KEY))!).records.map((r: { id: string }) => r.id)).toEqual(["new"]);
    const full = memoryKV({ [HISTORY_KEY_V1]: JSON.stringify({ v: 1, records: [{ ...rec, id: "old" }] }) });
    await addRecord({ ...full, set: () => Promise.reject(new Error("disk full")) }, { ...rec, id: "new" });
    expect(await full.get(HISTORY_KEY_V1)).not.toBeNull();
    warn.mockRestore();
  });

  it("50 long matches at a table of 8 stay far below Android's 2 MB per entry", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    // 60 rounds, 8 seats, 3 decisions each; every decision of mine analysed.
    const decisions = Array.from({ length: 60 * 24 }, (_, i) => ({ round: 1 + Math.floor(i / 24), seat: Math.floor((i % 24) / 3), action: i % 3 === 2 ? ("stand" as const) : ("hit" as const) }));
    const analysis = decisions.flatMap((d, index) => (d.seat === 0 ? [{ index, grade: "mistake" as const, standWin: 0.123456789, hitWin: 0.987654321 }] : []));
    const big = Array.from({ length: MAX_HISTORY }, (_, i) => ({ ...rec, id: `r${i}`, decisions, analysis }));
    expect(exportHistory(big).length).toBeLessThan(1_000_000);
  });
});

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(3)
    .filter((c) => typeof c === "string")
    .join(" | ");
const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function" && !n.props.disabled)[0];

describe("history screens", () => {
  it("lists the matches (with a limit) and opens one", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const onOpen = jest.fn();
    const onMore = jest.fn();
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<HistoryScreen records={[rec, { ...rec, id: "b" }, { ...rec, id: "c" }]} limit={2} onOpen={onOpen} onBack={jest.fn()} onMore={onMore} />);
    });
    expect(textOf(r)).toContain("Jeszcze 1 partia w Oczko Pro");
    const rows = r.root.findAll((n) => typeof n.props.accessibilityLabel === "string" && n.props.accessibilityLabel.includes("Rodzinne") && typeof n.props.onPress === "function");
    await act(async () => rows[0].props.onPress());
    expect(onOpen).toHaveBeenCalledWith(rec);
  });

  it("replays move by move and analyses", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const onAnalysed = jest.fn();
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<ReplayScreen record={rec} onBack={jest.fn()} onAnalysed={onAnalysed} evaluate={async () => ({ winIfStand: 0.5, winIfHit: 0.5 }) as Evaluation} />);
    });
    expect(textOf(r)).toContain("Runda 1 — rozdanie");
    await act(async () => button(r, "Następny ruch").props.onPress());
    expect(textOf(r)).toMatch(/Starczy|Dobieram/);
    await act(async () => button(r, "Analizuj moje decyzje").props.onPress());
    expect(onAnalysed).toHaveBeenCalled();
    expect(textOf(r)).toContain("Twoje decyzje:");
  });

  it("charges for an analysis only when it is there, and none are left: the offer", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    const spend = jest.fn();
    const locked = jest.fn();
    const show = async (left: number, result: Evaluation | null) => {
      let r!: ReactTestRenderer;
      await act(async () => {
        r = create(
          <ReplayScreen record={rec} onBack={jest.fn()} onAnalysed={jest.fn()} evaluate={async () => result} analysesLeft={left} spendAnalysis={spend} onAnalyseLocked={locked} />
        );
      });
      await act(async () => button(r, "Analizuj moje decyzje").props.onPress());
      return r;
    };
    const done = { winIfStand: 0.5, winIfHit: 0.5 } as Evaluation;
    // Interrupted (another analysis took the evaluator over): free, may be repeated.
    expect(button(await show(1, null), "Analizuj moje decyzje")).toBeDefined();
    expect(spend).not.toHaveBeenCalled();
    await show(1, done);
    expect(spend).toHaveBeenCalledTimes(1);
    expect(locked).not.toHaveBeenCalled();
    expect(textOf(await show(0, done))).not.toContain("Twoje decyzje:");
    expect(locked).toHaveBeenCalledTimes(1);
    expect(spend).toHaveBeenCalledTimes(1);
  });
});

describe("replay edge cases", () => {
  it("replays a last round decided in the deal (no decisions in it)", () => {
    // Bank 1:1 without perskie oczko, 2 start cards: find a seed whose round 2
    // ends at once (the player gets two aces = fura), after round 1 played by "stand".
    const { newMatch, matchApply, nextRound } = jest.requireActual("../../engine/match") as typeof import("../../engine/match");
    const rules: Rules = { ...PRESETS.bank, startCards: 2, persian: "off", target: 1, bankTie: "nobody" };
    for (let seed = 0; seed < 50000; seed++) {
      let m = newMatch(rules, 2, seed, 0);
      if (m.round.result) continue;
      const decisions = [];
      while (m.round.turn !== null) {
        decisions.push({ round: 1, seat: m.round.turn, action: "stand" as const });
        m = (matchApply(m, m.round.turn, "stand") as { state: typeof m }).state;
      }
      if (m.winner !== null) continue;
      const m2 = nextRound(m);
      if ("error" in m2 || !m2.round.result || m2.winner === null) continue;
      const rec: HistoryRecord = {
        v: 1,
        engineVersion: ENGINE_VERSION,
        id: "x",
        date: 1,
        setup: { v: 1, rules, seats: [{ kind: "human", name: "Ty" }, { kind: "bot", persona: "ola", name: "Ola" }], seed, mode: "match", first: 0 },
        me: 0,
        decisions,
        scores: m2.scores,
        winner: m2.winner,
        rounds: 2,
      };
      expect(replayMatches(rec)).toBe(true);
      return;
    }
    throw new Error("no such seed");
  });
});

describe("the replay's seek bar", () => {
  it("moves by touch and by a screen reader", async () => {
    const rec = await playedRecord({ ...DEFAULT_RULES, target: 2 });
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<ReplayScreen record={rec} onBack={jest.fn()} onAnalysed={jest.fn()} evaluate={async () => null} />);
    });
    const bar = () => r.root.findAll((n) => n.props.accessibilityRole === "adjustable" && typeof n.props.onResponderMove === "function")[0].props;
    const max = bar().accessibilityValue.max;
    await act(async () => bar().onLayout({ nativeEvent: { layout: { width: 200 } } }));
    await act(async () => bar().onResponderMove({ nativeEvent: { locationX: 100 } }));
    expect(bar().accessibilityValue.now).toBe(Math.round(max / 2));
    await act(async () => bar().onResponderMove({ nativeEvent: { locationX: 900 } }));
    expect(bar().accessibilityValue.now).toBe(max);
    await act(async () => bar().onAccessibilityAction({ nativeEvent: { actionName: "decrement" } }));
    expect(bar().accessibilityValue.now).toBe(max - 1);
  });
});
