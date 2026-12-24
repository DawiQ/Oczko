import { Animated, Text } from "react-native";
import { act, create, type ReactTestRenderer } from "react-test-renderer";

import { DEFAULT_RULES, PRESETS } from "../../engine/rules";
import { pl } from "../../i18n";
import { DEFAULT_CHOICES, type NewGameChoices } from "../../storage/newGame";
import { lobbyLayout } from "../../table/layout";
import { LobbyScreen } from "../LobbyScreen";
import { maxRivals, seated } from "../seats";

const instant = () => ({ start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }), stop() {}, reset() {} }) as unknown as Animated.CompositeAnimation;
Object.assign(Animated, { timing: instant, spring: instant });

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(4)
    .filter((c) => typeof c === "string" || typeof c === "number")
    .join(" | ");
const buttons = (r: ReactTestRenderer, label: string) => r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function" && !n.props.disabled);

describe("chairs", () => {
  it("as many rivals as the deck and the biggest table allow", () => {
    expect(maxRivals(DEFAULT_RULES)).toBe(7);
    expect(maxRivals(PRESETS.small24)).toBe(4);
  });

  it("a person sits down, is replaced, or the chair goes away — never the last one", () => {
    expect(seated(["ola", "hela"], 1, "witek")).toEqual(["ola", "witek"]);
    expect(seated(["ola", "hela"], 2, "ola")).toEqual(["ola", "hela", "ola"]);
    expect(seated(["ola", "hela"], 0, null)).toEqual(["hela"]);
    expect(seated(["ola"], 0, null)).toEqual(["ola"]);
  });
});

describe("LobbyScreen", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function render(props: Partial<React.ComponentProps<typeof LobbyScreen>> = {}) {
    const on = {
      onChoices: jest.fn(),
      onTraining: jest.fn(),
      onDeal: jest.fn(),
      onResume: jest.fn(),
      onFresh: jest.fn(),
      onFriends: jest.fn(),
      onHouseRules: jest.fn(),
      onHistory: jest.fn(),
      onSettings: jest.fn(),
    };
    let choices: NewGameChoices = props.choices ?? DEFAULT_CHOICES;
    let r!: ReactTestRenderer;
    const el = () => (
      <LobbyScreen
        rules={DEFAULT_RULES}
        training={false}
        {...on}
        {...props}
        choices={choices}
        onChoices={(c) => {
          choices = c;
          on.onChoices(c);
          r.update(el());
        }}
      />
    );
    act(() => {
      r = create(el());
    });
    const press = (label: string, last = false) => {
      const all = buttons(r, label);
      if (!all.length) throw new Error(`no button "${label}" in: ${textOf(r)}`);
      act(() => all[last ? all.length - 1 : 0].props.onPress());
    };
    return { r, on, press, now: () => choices };
  }

  it("changes who sits at the table: another person, a new chair, one chair less", () => {
    const { r, press, now } = render();
    press("Ola. Średnia");
    expect(textOf(r)).toContain("Kto siada?");
    press("Hrabia. Mistrz", true);
    expect(now().bots).toEqual(["hrabia", "hela", "marek"]);
    press("Dostaw krzesło");
    expect(buttons(r, "Odsuń krzesło")).toHaveLength(0); // nothing to take away yet
    press("Hrabia. Mistrz", true);
    expect(now().bots).toEqual(["hrabia", "hela", "marek", "hrabia"]);
    expect(textOf(r)).toContain("Hrabia II");
    press("Hela. Ostrożna");
    press("Odsuń krzesło");
    expect(now().bots).toEqual(["hrabia", "marek", "hrabia"]);
    act(() => r.unmount());
  });

  it("no more chairs than the deck allows; too many people for a smaller deck: no deal", () => {
    const full = render({ rules: PRESETS.small24, choices: { ...DEFAULT_CHOICES, bots: ["ola", "hela", "marek", "kuba"] } });
    expect(buttons(full.r, "Dostaw krzesło")).toHaveLength(0);
    expect(buttons(full.r, "Rozdaj karty").length).toBeGreaterThan(0);
    act(() => full.r.unmount());
    const over = render({ rules: PRESETS.small24, choices: { ...DEFAULT_CHOICES, bots: ["ola", "hela", "marek", "kuba", "witek"] } });
    expect(textOf(over.r)).toContain("Za dużo rywali dla tej talii");
    expect(buttons(over.r, "Rozdaj karty")).toHaveLength(0);
    act(() => over.r.unmount());
  });

  it("the page: the mode and the length are circled; training has no length", () => {
    const { r, press, now, on } = render();
    press("Z bankierem");
    press("1 runda");
    expect(now()).toMatchObject({ mode: "bank", length: "single" });
    const checked = r.root.findAll((n) => n.props.accessibilityRole === "radio" && n.props.accessibilityState?.checked && typeof n.props.onPress === "function").map((n) => n.props.accessibilityLabel);
    expect([...new Set(checked)]).toEqual(["Z bankierem", "1 runda"]);
    press("Trening");
    expect(on.onTraining).toHaveBeenCalledWith(true);
    act(() => r.unmount());
    const training = render({ training: true });
    expect(textOf(training.r)).toContain("Z podpowiedziami trenera");
    expect(textOf(training.r)).not.toContain("Do ilu punktów");
    act(() => training.r.unmount());
  });

  it("without Oczko Pro the seventh and the eighth seat carry a tag", () => {
    const six = { ...DEFAULT_CHOICES, bots: ["ola", "hela", "marek", "kuba", "witek"] as NewGameChoices["bots"] };
    const tag = (props: Partial<React.ComponentProps<typeof LobbyScreen>>) => {
      const { r } = render(props);
      const t = textOf(r).includes(pl.premium.tag);
      act(() => r.unmount());
      return t;
    };
    expect(tag({ pro: false, choices: { ...six, bots: six.bots.slice(0, 4) } })).toBe(false);
    expect(tag({ pro: false, choices: six })).toBe(true);
    expect(tag({ pro: true, choices: six })).toBe(false);
  });

  it("an unfinished match: its people and points; play on, or set up another", () => {
    const seats = [
      { name: "Ty", me: true, color: "#000", score: 4 },
      { name: "Ola", persona: "ola", color: "#000", score: 6 },
    ];
    const { r, press, on } = render({ resume: { line: "Rodzinne · do 10 pkt · runda 7", seats } });
    const t = textOf(r);
    for (const x of ["Niedokończona partia", "Rodzinne · do 10 pkt · runda 7", "Ty", "Ola"]) expect(t).toContain(x);
    expect(t).not.toContain("Marek");
    expect(r.root.findAll((n) => n.props.accessibilityLabel === "Punkty: Ty 4, Ola 6").length).toBeGreaterThan(0);
    expect(buttons(r, "Dostaw krzesło")).toHaveLength(0);
    press("Gramy dalej");
    press("Od nowa");
    expect(on.onResume).toHaveBeenCalledTimes(1);
    expect(on.onFresh).toHaveBeenCalledTimes(1);
    act(() => r.unmount());
  });

  it("somebody greets when the app opens, and whoever sits down — unless the remarks are off", () => {
    const said = (r: ReactTestRenderer) => Object.values(pl.personas).filter((p) => textOf(r).includes(p.says.hello)).length;
    const wait = (ms: number) => act(() => void jest.advanceTimersByTime(ms));
    const a = render({ greet: true });
    expect(said(a.r)).toBe(0);
    wait(1000);
    expect(said(a.r)).toBe(1);
    wait(3000);
    expect(said(a.r)).toBe(0);
    a.press("Dostaw krzesło");
    a.press("Witek. Ryzykant", true);
    expect(textOf(a.r)).toContain(pl.personas.witek.says.hello);
    act(() => a.r.unmount());
    const quiet = render({ greet: true, say: false });
    wait(1000);
    quiet.press("Dostaw krzesło");
    quiet.press("Witek. Ryzykant", true);
    expect(said(quiet.r)).toBe(0);
    act(() => quiet.r.unmount());
    const later = render();
    wait(1000);
    expect(said(later.r)).toBe(0);
    act(() => later.r.unmount());
  });
});

describe("the lobby's layout", () => {
  it.each([
    [320, 568, 20, 0],
    [360, 640, 24, 24],
    [360, 640, 24, 48],
    [360, 800, 24, 24],
    [393, 852, 59, 34],
    [412, 915, 32, 24],
  ])("everything has its place on the table (%i × %i)", (w, h, top, bottom) => {
    const tabs = 58 + Math.max(bottom, 6);
    // Seven rivals, or fewer and an empty chair.
    for (let n = 1; n <= 7; n++) {
      const l = lobbyLayout(n, w, h - tabs, top, tabs);
      expect(l.heads).toHaveLength(n);
      for (const x of l.heads) {
        expect(x.top).toBeGreaterThanOrEqual(l.bar + 44 - 8);
        expect(x.x - x.head * 0.42).toBeGreaterThanOrEqual(0);
        expect(x.x + x.head * 0.42).toBeLessThanOrEqual(w);
      }
      const names = l.edge + l.hem.top + l.hem.height;
      l.names.forEach((x) => expect(x.top).toBeGreaterThanOrEqual(names));
      // The page and the things: beside each other, between the names and the rail.
      expect(l.page.top).toBeGreaterThanOrEqual(names + 38);
      expect(l.page.top + l.page.height).toBeLessThanOrEqual(l.rail);
      expect(l.page.height).toBeGreaterThanOrEqual(h < 600 ? 170 : 210);
      expect(l.page.left + l.page.width).toBeLessThanOrEqual(l.side.left);
      expect(l.side.left + l.side.width).toBeLessThanOrEqual(w);
      const stock = { xl: 151, lg: 108, md: 79 }[l.stock];
      expect(stock + 2 * (l.thing + 21)).toBeLessThanOrEqual(l.side.height + 2);
      expect(l.rail + 12 + l.button + 5).toBeLessThanOrEqual(h - tabs);
    }
  });
});
