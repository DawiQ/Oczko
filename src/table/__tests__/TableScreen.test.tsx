// The table rendered from snapshots of a mocked game (no engine behind the buttons).
import { Animated, Image, StyleSheet, Text } from "react-native";
import { act, create as mount, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

import { threshold } from "../../ai/policies";
import { DEFAULT_RULES, PRESETS, type Rules } from "../../engine/rules";
import { GameController } from "../../game/GameController";
import { INSTANT } from "../../game/pace";
import { makeSetup, type GameMode } from "../../game/setup";
import type { GameSnapshot, TableGame } from "../../game/TableGame";
import { pl } from "../../i18n";
import { memoryKV } from "../../storage/kv";
import { DialogProvider } from "../../ui/Dialog";
import { PEOPLE } from "../../ui/people";
import { TableScreen } from "../TableScreen";

// Every screen is taken down after its test: the table has timers (a remark
// disappears by itself).
const mounted: ReactTestRenderer[] = [];
const create = (el: React.ReactElement) => {
  const r = mount(el);
  mounted.push(r);
  return r;
};
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));

const instant = () =>
  ({ start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }), stop() {}, reset() {} }) as unknown as Animated.CompositeAnimation;
Object.assign(Animated, { timing: instant, spring: instant, loop: instant, parallel: instant });

/** Snapshots from a real game, played by "stand at 15". */
async function snapshots(rules: Rules, mode: GameMode = "match", bots = ["ola", "hela", "marek"]) {
  const g = new GameController(makeSetup(rules, bots as never, mode, 11), {
    sleep: () => Promise.resolve(),
    pace: INSTANT,
    decide: async (_s, v, r) => threshold(17)(v, r),
  });
  const seen: GameSnapshot[] = [];
  for (let i = 0; i < 2000; i++) {
    await g.idle();
    const s = g.getSnapshot();
    seen.push(s);
    if (s.phase === "matchEnd") break;
    if (s.phase === "roundEnd") g.nextRound();
    else if (s.phase === "myTurn") (s.view.myValue.total < 15 ? g.hit : g.stand)();
  }
  return seen;
}

function fake(snap: GameSnapshot): TableGame & Record<string, jest.Mock> {
  return {
    getSnapshot: () => snap,
    subscribe: () => () => {},
    hit: jest.fn(() => null),
    stand: jest.fn(() => null),
    nextRound: jest.fn(() => null),
    skipToEnd: jest.fn(() => null),
    rematch: jest.fn(() => null),
    replayRound: jest.fn(() => null),
    abandon: jest.fn(),
  } as never;
}

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(3)
    .filter((c) => typeof c === "string" || typeof c === "number")
    .join(" | ");
const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function" && !n.props.disabled)[0];

async function render(snap: GameSnapshot, extra: Partial<React.ComponentProps<typeof TableScreen>> = {}) {
  const game = fake(snap);
  const props = { onExit: jest.fn(), onNewGame: jest.fn(), onRules: jest.fn(), onGiveUp: jest.fn(), ...extra };
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(
      <DialogProvider>
        <TableScreen game={game} kv={memoryKV({ "oczko.hints.v1": JSON.stringify({ v: 1, seen: ["firstTurn", "first21", "firstBust", "bank", "persian"] }) })} {...props} />
      </DialogProvider>
    );
  });
  return { r, game, props };
}

jest.setTimeout(60000);

describe("TableScreen", () => {
  let family: GameSnapshot[];
  let bank: GameSnapshot[];
  beforeAll(async () => {
    family = await snapshots({ ...DEFAULT_RULES, target: 2 });
    bank = await snapshots({ ...PRESETS.bank, target: 2 }, "match", ["ola", "kuba", "hela", "witek", "zosia"]);
  });

  it("on my turn: the rivals, my hand, Dobieram / Starczy", async () => {
    const snap = family.find((s) => s.phase === "myTurn" && s.view.myValue.total < 21)!;
    const { r, game } = await render(snap);
    const t = textOf(r);
    expect(t).toContain(`Runda ${snap.roundNo}`);
    expect(t).toMatch(/Twój ruch|Dobrana karta|Starczy/);
    for (const seat of snap.seats.filter((x) => x.seat !== snap.me)) {
      const label = r.root.findAll((n) => typeof n.props.accessibilityLabel === "string" && n.props.accessibilityLabel.startsWith(seat.name + ","));
      expect(label.length).toBeGreaterThan(0);
    }
    const live = r.root.findAll((n) => n.props.accessibilityLiveRegion === "polite");
    expect(live.length).toBeGreaterThan(0);
    await act(async () => button(r, "Dobieram").props.onPress());
    await act(async () => button(r, "Starczy").props.onPress());
    expect(game.hit).toHaveBeenCalledTimes(1);
    expect(game.stand).toHaveBeenCalledTimes(1);
  });

  it("while the others play: 'Pokaż wynik' once I am done", async () => {
    const snap = bank.find((s) => s.canSkip && (s.phase === "othersTurn" || s.phase === "bankTurn"));
    if (!snap) return; // every round ended before the person moved
    const { r, game } = await render(snap);
    expect(button(r, "Dobieram")).toBeUndefined();
    await act(async () => button(r, "Pokaż wynik").props.onPress());
    expect(game.skipToEnd).toHaveBeenCalled();
    expect(textOf(r)).toContain("BANK");
  });

  it("a rival with a fura makes a face and says so; the remark is not read out", async () => {
    const before = family.find((x) => x.phase === "myTurn")!;
    const id = Math.max(...before.lastEvents.map((e) => e.id)) + 1;
    const after: GameSnapshot = {
      ...before,
      seats: before.seats.map((x) => (x.seat === 1 ? { ...x, status: "bust", cards: 3 } : x)),
      lastEvents: [{ id, event: { t: "bust", seat: 1 } }],
    };
    const text = pl.personas.ola.says.bust;
    for (const banter of [true, false]) {
      let now = before;
      let tell = () => {};
      const game = { ...fake(before), getSnapshot: () => now, subscribe: (fn: () => void) => ((tell = fn), () => {}) };
      let r!: ReactTestRenderer;
      await act(async () => {
        r = create(
          <DialogProvider>
            <TableScreen game={game} kv={memoryKV()} onExit={jest.fn()} onNewGame={jest.fn()} banter={banter} />
          </DialogProvider>
        );
      });
      const faces = () =>
        r.root.findAll((n) => (n.type as unknown) === Image && (StyleSheet.flatten(n.props.style) as { opacity?: number } | undefined)?.opacity !== 0).map((n) => n.props.source);
      expect(faces()).not.toContain(PEOPLE.ola.bust);
      await act(async () => {
        now = after;
        tell();
      });
      expect(faces()).toContain(PEOPLE.ola.bust);
      expect(faces()).not.toContain(PEOPLE.ola.calm);
      expect(textOf(r).includes(text)).toBe(banter);
      if (banter) {
        let n: ReactTestInstance | null = r.root.findAll((x) => (x.type as unknown) === Text && x.props.children === text)[0];
        while (n && n.props.importantForAccessibility !== "no-hide-descendants") n = n.parent;
        expect(n).not.toBeNull();
        // Over Wi‑Fi: the guest whom this bot stood in for is back in mid-sentence.
        await act(async () => {
          now = { ...after, seats: after.seats.map((x) => (x.seat === 1 ? { ...x, persona: null, kind: "remote" } : x)) };
          tell();
        });
        expect(textOf(r)).not.toContain(text);
      }
      await act(async () => r.unmount());
    }
  });

  it("at the round's end somebody has the last word (unless the remarks are off)", async () => {
    const snap = family.find((x) => x.phase === "roundEnd" && x.result!.points.some((p) => p > 0))!;
    const says = snap.seats.flatMap((x) => (x.persona ? [pl.personas[x.persona].says.win, pl.personas[x.persona].says.yours] : []));
    const said = async (banter: boolean) => {
      const { r } = await render(snap, { banter });
      const t = textOf(r);
      await act(async () => r.unmount());
      return says.filter((x) => t.includes(x)).length;
    };
    expect(await said(true)).toBe(1);
    expect(await said(false)).toBe(0);
  });

  it("the round's end: every hand, the points, next round", async () => {
    const snap = family.find((s) => s.phase === "roundEnd")!;
    const { r, game } = await render(snap);
    const t = textOf(r);
    expect(t).toMatch(/Punkt dla|Punkty dla|Nikt nie punktuje/);
    expect(t).toContain(`Punkty · do ${snap.target}`);
    for (const seat of snap.seats) expect(t).toContain(seat.name);
    await act(async () => button(r, "Następna runda").props.onPress());
    expect(game.nextRound).toHaveBeenCalled();
  });

  it("the match's end: podium, rematch, new game, lobby", async () => {
    const snap = family[family.length - 1];
    expect(snap.phase).toBe("matchEnd");
    const { r, game, props } = await render(snap);
    expect(textOf(r)).toMatch(/Partia dla Ciebie!|Partię wygrywa/);
    expect(textOf(r)).toContain("1. miejsce");
    await act(async () => button(r, "Rewanż").props.onPress());
    await act(async () => button(r, "Nowa gra").props.onPress());
    await act(async () => button(r, "Do lobby").props.onPress());
    expect(game.rematch).toHaveBeenCalled();
    expect(props.onNewGame).toHaveBeenCalled();
    expect(props.onExit).toHaveBeenCalled();
  });

  it("the match's end lists new badges", async () => {
    const snap = family[family.length - 1];
    const { r } = await render(snap, { newBadges: [{ name: "Równe 21", desc: "Runda zakończona z 21" }] });
    expect(textOf(r)).toContain("Nowa odznaka: Równe 21");
  });

  it("the menu: rules, leave, give up (confirmed)", async () => {
    const snap = family.find((s) => s.phase === "myTurn")!;
    const { r, game, props } = await render(snap);
    await act(async () => button(r, "Menu").props.onPress());
    expect(textOf(r)).toContain("Poddaj partię");
    await act(async () => button(r, "Poddaj partię").props.onPress());
    expect(textOf(r)).toContain("Poddać partię?");
    const confirm = r.root.findAll((n) => typeof n.props.onPress === "function" && textOf({ root: n } as ReactTestRenderer) === "Poddaj")[0];
    await act(async () => confirm.props.onPress());
    expect(game.abandon).toHaveBeenCalled();
    expect(props.onGiveUp).toHaveBeenCalled();
    expect(props.onExit).toHaveBeenCalled();
  });

  it("shows a one-time tip and remembers it", async () => {
    const snap = family.find((s) => s.phase === "myTurn")!;
    const kv = memoryKV();
    const game = fake(snap);
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(
        <DialogProvider>
          <TableScreen game={game} kv={kv} onExit={jest.fn()} onNewGame={jest.fn()} onRules={jest.fn()} />
        </DialogProvider>
      );
    });
    expect(textOf(r)).toContain("„Dobieram” bierze kartę");
    await act(async () => button(r, "Rozumiem").props.onPress());
    expect(textOf(r)).not.toContain("„Dobieram” bierze kartę");
    expect(JSON.parse((await kv.get("oczko.hints.v1"))!)).toEqual({ v: 1, seen: ["firstTurn"] });
  });
});

describe("\"Perskie oczko!\" on the table", () => {
  it("stays for its whole time, whatever moves come meanwhile", async () => {
    jest.useFakeTimers();
    try {
      const all = await snapshotsNow();
      let snap = all;
      let notify = () => {};
      const game = { ...fake(snap), getSnapshot: () => snap, subscribe: (f: () => void) => ((notify = f), () => {}) };
      let r!: ReactTestRenderer;
      await act(async () => {
        r = create(
          <DialogProvider>
            <TableScreen game={game} kv={memoryKV()} onExit={jest.fn()} onNewGame={jest.fn()} />
          </DialogProvider>
        );
      });
      const show = async (lastEvents: GameSnapshot["lastEvents"]) =>
        act(async () => {
          snap = { ...snap, lastEvents };
          notify();
        });
      const up = () => textOf(r).includes("dwa asy wygrywają wszystko");
      await show([{ id: 1000, event: { t: "persian", seat: 1 } }]);
      expect(up()).toBe(true);
      for (let i = 1; i <= 4; i++) {
        await act(async () => void jest.advanceTimersByTime(400));
        await show([{ id: 1000 + i, event: { t: "stand", seat: 2 } }]);
        expect(up()).toBe(true);
      }
      await act(async () => void jest.advanceTimersByTime(1000));
      expect(up()).toBe(false);
      await show([{ id: 1005, event: { t: "stand", seat: 3 } }]);
      expect(up()).toBe(false); // once
      act(() => r.unmount());
    } finally {
      jest.useRealTimers();
    }
  });
});

/** A snapshot on my turn, without waiting for a timer. */
async function snapshotsNow(): Promise<GameSnapshot> {
  const g = new GameController({ ...makeSetup(DEFAULT_RULES, ["ola", "hela", "marek"], "match", 11), first: 3 }, { sleep: () => Promise.resolve(), pace: INSTANT });
  await g.idle();
  return g.getSnapshot();
}

describe("the two moves", () => {
  const tones = (r: ReactTestRenderer) => ["hit", "stand"].map((id) => r.root.findAll((n) => n.props.testID === id && "tone" in n.props)[0].props.tone);

  it("look the same until something speaks for one of them", async () => {
    const snap = await snapshotsNow();
    expect(snap.phase).toBe("myTurn");
    expect(tones((await render(snap)).r)).toEqual(["plain", "plain"]);
    expect(tones((await render(snap, { recommend: "hit" })).r)).toEqual(["accent", "plain"]);
    const at21 = { ...snap, view: { ...snap.view, myValue: { ...snap.view.myValue, total: 21 } } };
    expect(tones((await render(at21)).r)).toEqual(["plain", "accent"]);
  });

  it("one panel at a time: a tip hides the trainer; a forced move has none", async () => {
    const snap = await snapshotsNow();
    const trainer = () => <Text>PANEL</Text>;
    expect(textOf((await render(snap, { trainer })).r)).toContain("PANEL");
    expect(textOf((await render({ ...snap, view: { ...snap.view, legal: ["hit"] } }, { trainer })).r)).not.toContain("PANEL");
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(
        <DialogProvider>
          <TableScreen game={fake(snap)} kv={memoryKV()} onExit={jest.fn()} onNewGame={jest.fn()} trainer={trainer} />
        </DialogProvider>
      );
    });
    expect(textOf(r)).toContain("„Dobieram” bierze kartę");
    expect(textOf(r)).not.toContain("PANEL");
  });

  it("hides the table from TalkBack under the menu", async () => {
    const { r } = await render(await snapshotsNow());
    const hidden = () => r.root.findAll((n) => typeof n.type === "string" && n.props.importantForAccessibility === "no-hide-descendants" && n.findAll((x) => x.props.testID === "hit").length > 0).length;
    expect(hidden()).toBe(0);
    await act(async () => button(r, "Menu").props.onPress());
    expect(hidden()).toBeGreaterThan(0);
  });
});

describe("score animation", () => {
  it("shows +N when a score grows", async () => {
    const { ScorePop } = jest.requireActual("../OpponentSeat") as typeof import("../OpponentSeat");
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(
        <ScorePop value={2} reduceMotion={false}>
          <Text>2</Text>
        </ScorePop>
      );
    });
    expect(textOf(r)).not.toContain("+");
    await act(async () => {
      r.update(
        <ScorePop value={3} reduceMotion={false}>
          <Text>3</Text>
        </ScorePop>
      );
    });
    expect(textOf(r)).toContain("+1");
  });
});
