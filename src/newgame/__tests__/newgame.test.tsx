import { act, create, type ReactTestRenderer } from "react-test-renderer";
import { Text } from "react-native";

import { withPreset } from "../../engine/presets";
import { DEFAULT_RULES, PRESETS } from "../../engine/rules";
import { facesPreset, preview, summaryLines, withFaces } from "../rulesText";

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(3)
    .filter((c) => typeof c === "string")
    .join(" | ");

describe("rules in words", () => {
  it("recognises the face presets", () => {
    expect(facesPreset(DEFAULT_RULES)).toBe("234");
    expect(facesPreset(withFaces(DEFAULT_RULES, 3, 4, 5))).toBe("345");
    expect(facesPreset(withFaces(DEFAULT_RULES, 2, 2, 2))).toBe("custom");
    expect(facesPreset(withFaces(DEFAULT_RULES, 1, 1, 2))).toBe("112");
    expect(withFaces(DEFAULT_RULES, 3, 4, 5).values[10]).toBe(10);
  });

  it("summarises and previews neutrally", () => {
    expect(summaryLines(DEFAULT_RULES)).toEqual(["Rodzinne · W 2, D 3, K 4 · 52 karty", "Perskie oczko · As za 11"]);
    expect(summaryLines({ ...PRESETS.bank, persian: "off", ace: "oneOrEleven", deck: 24 })).toEqual([
      "Z bankierem · W 2, D 3, K 4 · 24 karty",
      "Bez perskiego oczka · As za 1 lub 11",
    ]);
    for (const r of [DEFAULT_RULES, PRESETS.bank, { ...PRESETS.bank, bankTie: "nobody" as const }]) expect(preview(r)).not.toMatch(/(łeś|łaś)/);
    expect(preview({ ...PRESETS.bank, bankTie: "nobody" })).not.toContain("remisy");
    expect(summaryLines({ ...DEFAULT_RULES, persian: "is21" })[1]).toBe("Dwa asy = 21 · As za 11");
    expect(summaryLines(withPreset(DEFAULT_RULES, "pontoon"))[1]).toBe("Bez perskiego oczka · As za 1 lub 11 · Pontoon · Pięć kart");
    expect(preview({ ...DEFAULT_RULES, persian: "is21" })).toContain("Dwa asy liczą się jak 21.");
  });

  it("the editor picks a rule set; a change makes the rules custom", () => {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { RulesEditor } = require("../RulesEditor") as typeof import("../RulesEditor");
    /* eslint-enable @typescript-eslint/no-require-imports */
    let rules = DEFAULT_RULES;
    let r!: ReactTestRenderer;
    const render = () => act(() => {
      const el = <RulesEditor rules={rules} onChange={(x) => (rules = x)} />;
      if (r) r.update(el);
      else r = create(el);
    });
    render();
    const pick = (label: string) => {
      const b = r.root.findAll((n) => n.props.accessibilityLabel?.startsWith?.(label) && typeof n.props.onPress === "function")[0];
      act(() => b.props.onPress());
      render();
    };
    expect(textOf(r)).not.toContain("Własne · ");
    pick("Oko bere");
    expect(rules).toMatchObject({ deck: 32, persian: "is21", mode: "bank" });
    expect([rules.values[11], rules.values[12], rules.values[13]]).toEqual([1, 1, 2]);
    pick("Wygrywają");
    expect(rules.persian).toBe("wins");
    // The bank passing on two aces only with the rule where they win.
    pick("Po perskim");
    expect(rules.bankRotation).toBe("onPersian");
    pick("Liczą 21");
    expect(rules).toMatchObject({ persian: "is21", bankRotation: "everyRound" });
    expect(r.root.findAll((n) => n.props.accessibilityLabel === "Po perskim")).toHaveLength(0);
    // Ajnc has the cards of 17 und 4: the one picked stays marked.
    pick("Ajnc");
    const marked = () => r.root.findAll((n) => n.props.accessibilityState?.checked && typeof n.props.onPress === "function").map((n) => n.props.accessibilityLabel as string);
    expect(marked().some((l) => l.startsWith("Ajnc"))).toBe(true);
    pick("17 und 4");
    expect(marked().some((l) => l.startsWith("17 und 4"))).toBe(true);
    expect(marked().some((l) => l.startsWith("Ajnc"))).toBe(false);
    // From 1 · 1 · 2 to own values: the counters appear.
    pick("Oko bere");
    pick("Własne");
    expect(r.root.findAll((n) => n.props.accessibilityLabel === "Walet: więcej").length).toBeGreaterThan(0);
    expect(textOf(r)).toContain("Własne");
    act(() => r.unmount());
  });
});
