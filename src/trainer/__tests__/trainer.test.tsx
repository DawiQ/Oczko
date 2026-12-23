import { Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import type { ChunkedEvaluator, Evaluation } from "../../ai/evaluate";
import { threshold } from "../../ai/policies";
import { DEFAULT_RULES } from "../../engine/rules";
import { GameController } from "../../game/GameController";
import { INSTANT } from "../../game/pace";
import { makeSetup } from "../../game/setup";
import type { GameSnapshot } from "../../game/TableGame";
import { TrainerPanel, useTrainer, type HintGate, type TrainerState } from "../TrainerPanel";

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(3)
    .filter((c) => typeof c === "string")
    .join(" ");

async function myTurn(): Promise<GameSnapshot> {
  const g = new GameController(makeSetup(DEFAULT_RULES, ["ola"], "training", 4), {
    sleep: () => Promise.resolve(),
    pace: INSTANT,
    decide: async (_s, v, r) => threshold(17)(v, r),
  });
  await g.idle();
  return g.getSnapshot();
}

describe("trainer", () => {
  it("shows P(fura) and both chances, the better one in the a11y text", async () => {
    const e: Evaluation = { bustIfHit: 0.38, winIfStand: 0.54, winIfHit: 0.41, best: "stand", confidence: 0.9, samples: 1500 };
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<TrainerPanel evaluation={e} />);
    });
    expect(textOf(r)).toContain("38%");
    expect(textOf(r)).toContain("54%");
    expect(textOf(r)).toContain("41%");
    const label = r.root.findAll((n) => typeof n.props.accessibilityLabel === "string" && n.props.accessibilityLabel.startsWith("Trener:"))[0];
    expect(label.props.accessibilityLabel).toContain("Lepiej: Starczy");
  });

  it("evaluates on my turn only, from my view", async () => {
    const snap = await myTurn();
    expect(snap.phase).toBe("myTurn");
    const seen: unknown[] = [];
    const fake: ChunkedEvaluator = {
      cancel: () => {},
      evaluate: async (view) => {
        seen.push(view);
        return { bustIfHit: 0, winIfStand: 0.2, winIfHit: 0.6, best: "hit", confidence: 1, samples: 1500 };
      },
    };
    let result: TrainerState = null;
    function Probe({ s, on }: { s: GameSnapshot; on: boolean }) {
      result = useTrainer(s, on, { evaluatorFactory: () => fake }).state;
      return null;
    }
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<Probe s={snap} on />);
    });
    expect(result).toMatchObject({ best: "hit" });
    expect(seen).toHaveLength(1);
    expect(JSON.stringify(seen[0])).not.toMatch(/"(stock|seed)"/);
    await act(async () => r.update(<Probe s={snap} on={false} />));
    expect(result).toBeNull();
  });

  it("a free player's hint waits for a tap and is spent once per decision", async () => {
    const snap = await myTurn();
    const fake: ChunkedEvaluator = {
      cancel: () => {},
      evaluate: jest.fn(async () => ({ bustIfHit: 0, winIfStand: 0.2, winIfHit: 0.6, best: "hit" as const, confidence: 1, samples: 1500 })),
    };
    const gate: HintGate = { left: 1, spend: jest.fn((): boolean => gate.left-- > 0) };
    let result: TrainerState = null;
    let ask = () => {};
    function Probe({ s, on }: { s: GameSnapshot; on: boolean }) {
      ({ state: result, ask } = useTrainer(s, on, { evaluatorFactory: () => fake, gate }));
      return null;
    }
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<Probe s={snap} on />);
    });
    expect(result).toBe("ask");
    expect(gate.spend).not.toHaveBeenCalled();
    expect(fake.evaluate).not.toHaveBeenCalled();
    await act(async () => {
      ask();
      ask(); // a double tap
    });
    expect(result).toMatchObject({ best: "hit" });
    // Off and on again: the same decision is not paid for twice.
    await act(async () => r.update(<Probe s={snap} on={false} />));
    await act(async () => r.update(<Probe s={snap} on />));
    expect(gate.spend).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ best: "hit" });
    // The next decision: nothing left.
    const next: GameSnapshot = { ...snap, roundNo: snap.roundNo + 1 };
    await act(async () => r.update(<Probe s={next} on />));
    expect(result).toBe("locked");
  });

  it("the panel asks before it spends", async () => {
    const onAsk = jest.fn();
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<TrainerPanel evaluation="ask" left={2} onAsk={onAsk} />);
    });
    expect(textOf(r)).toContain("Pokaż podpowiedź");
    expect(textOf(r)).toContain("dziś zostało: 2");
    await act(async () => r.root.findAll((n) => n.props.testID === "trainer-ask" && typeof n.props.onPress === "function")[0].props.onPress());
    expect(onAsk).toHaveBeenCalledTimes(1);
  });

  it("stays silent on a forced move (no hint spent)", async () => {
    const snap = await myTurn();
    const forced: GameSnapshot = { ...snap, view: { ...snap.view, legal: ["hit"] } };
    const fake: ChunkedEvaluator = { cancel: () => {}, evaluate: jest.fn() };
    const gate: HintGate = { left: 3, spend: jest.fn(() => true) };
    let result: TrainerState = null;
    function Probe() {
      result = useTrainer(forced, true, { evaluatorFactory: () => fake, gate }).state;
      return null;
    }
    await act(async () => {
      create(<Probe />);
    });
    expect(result).toBeNull();
    expect(gate.spend).not.toHaveBeenCalled();
    expect(fake.evaluate).not.toHaveBeenCalled();
  });

  it("is locked when no hint is left", async () => {
    const snap = await myTurn();
    const fake: ChunkedEvaluator = { cancel: () => {}, evaluate: jest.fn() };
    let result: TrainerState = null;
    function Probe() {
      result = useTrainer(snap, true, { evaluatorFactory: () => fake, gate: { left: 0, spend: () => false } }).state;
      return null;
    }
    await act(async () => {
      create(<Probe />);
    });
    expect(result).toBe("locked");
    expect(fake.evaluate).not.toHaveBeenCalled();
  });
});
