// Base components: Button3D, Dialog, BottomSheet, Header, cards, Portrait.
import fs from "fs";
import path from "path";

import { Animated, Image, Pressable, Text } from "react-native";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";

import { cardOf } from "../../engine/cards";
import { BottomSheet } from "../BottomSheet";
import { Button3D } from "../Button3D";
import { PERSONAS } from "../../ai/personas";
import { DICTIONARIES } from "../../i18n";
import { BACKS, DECKS } from "../../premium/looks";
import { CARD_DIM, CardBack, CardFace, cardSpoken, pipsOf, rankLabel, rankLine, rankSize, type CardSize } from "../cards";
import { segmentRows } from "../controls";
import { DialogProvider, useConfirm, type ConfirmOptions } from "../Dialog";
import { ErrorBoundary } from "../ErrorBoundary";
import { Header } from "../Header";
import { FACES, PEOPLE, PEOPLE_SMALL, YOU, YOU_SMALL } from "../people";
import { Portrait, splitCopy } from "../Portrait";

// Animations finish at once (the flow is tested here, not the motion).
const instant = () =>
  ({ start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }), stop() {}, reset() {} }) as unknown as Animated.CompositeAnimation;
Object.assign(Animated, { timing: instant, spring: instant });

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => (n.props.children as unknown[] | string))
    .flat()
    .filter((c) => typeof c === "string")
    .join(" | ");

/** The outermost pressable element with this accessibility label. */
const byLabel = (r: ReactTestRenderer, label: string): ReactTestInstance => {
  const all = r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function");
  if (!all.length) throw new Error(`no button "${label}"`);
  return all[0];
};
const pressables = (r: ReactTestRenderer) => r.root.findAll((n) => typeof n.type !== "string" && typeof n.props.onPress === "function");

const render = (el: React.ReactElement) => {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(el);
  });
  return r;
};

describe("Button3D", () => {
  it("presses and labels itself", () => {
    const onPress = jest.fn();
    const r = render(<Button3D label="Dobieram" onPress={onPress} />);
    const b = byLabel(r, "Dobieram");
    expect(b.props.accessibilityRole).toBe("button");
    act(() => b.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("is disabled", () => {
    const r = render(<Button3D label="Starczy" disabled onPress={() => {}} />);
    const b = byLabel(r, "Starczy");
    expect(b.props.disabled).toBe(true);
    expect(b.props.accessibilityState).toEqual({ disabled: true });
  });

  it("keeps a 44 px touch target with the default height", () => {
    const r = render(<Button3D label="Graj" onPress={() => {}} />);
    const style = [byLabel(r, "Graj").props.style].flat(3).reduce((a, s) => ({ ...a, ...(s ?? {}) }), {});
    expect(style.height).toBeGreaterThanOrEqual(44);
  });
});

describe("Dialog", () => {
  function Asker({ options, onAnswer }: { options: ConfirmOptions; onAnswer: (ok: boolean) => void }) {
    const confirm = useConfirm();
    return <Pressable accessibilityLabel="ask" onPress={() => void confirm(options).then(onAnswer)} />;
  }

  it.each([
    ["Poddaj", true],
    ["Anuluj", false],
  ])("resolves when '%s' is pressed", async (button, expected) => {
    const onAnswer = jest.fn();
    const r = render(
      <DialogProvider>
        <Asker options={{ title: "Poddać partię?", confirmText: "Poddaj", destructive: true }} onAnswer={onAnswer} />
      </DialogProvider>
    );
    act(() => byLabel(r, "ask").props.onPress());
    expect(textOf(r)).toContain("Poddać partię?");
    const btn = pressables(r).find((n) => textOf({ root: n } as ReactTestRenderer) === button)!;
    await act(async () => btn.props.onPress());
    expect(onAnswer).toHaveBeenCalledWith(expected);
    expect(textOf(r)).not.toContain("Poddać partię?");
  });

  it("throws outside the provider", () => {
    const err = jest.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Asker options={{ title: "x", confirmText: "y" }} onAnswer={() => {}} />)).toThrow();
    err.mockRestore();
  });
});

describe("BottomSheet", () => {
  it("shows header, content and footer, and closes from the backdrop", () => {
    const onClose = jest.fn();
    const r = render(
      <BottomSheet snapPoints={[200, 400]} initialSnap={1} onClose={onClose} accessibilityLabel="Menu" header={<Text>Menu</Text>} footer={<Text>Stopka</Text>}>
        <Text>Zasady</Text>
      </BottomSheet>
    );
    const t = textOf(r);
    expect(t).toContain("Menu");
    expect(t).toContain("Zasady");
    expect(t).toContain("Stopka");
    act(() => byLabel(r, "Zamknij").props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("Header", () => {
  it("has a back button only with onBack", () => {
    const onBack = jest.fn();
    const r = render(<Header title="Nowa gra" onBack={onBack} />);
    act(() => byLabel(r, "Wróć").props.onPress());
    expect(onBack).toHaveBeenCalled();
    const r2 = render(<Header title="Profil" />);
    expect(pressables(r2)).toHaveLength(0);
  });
});

describe("cards", () => {
  const queenSpades = cardOf(12, 3);
  const tenHearts = cardOf(10, 0);

  it("labels cards for the eye and the screen reader", () => {
    expect(rankLabel(queenSpades)).toBe("D");
    expect(rankLabel(queenSpades, DICTIONARIES.en)).toBe("Q");
    expect(cardSpoken(queenSpades)).toBe("dama pik");
    expect(cardSpoken(tenHearts)).toBe("dziesiątka kier");
    expect(cardSpoken(cardOf(14, 1))).toBe("as karo");
    expect(cardSpoken(cardOf(2, 2))).toBe("dwójka trefl");
  });

  it("renders a face with its spoken name and a hidden back", () => {
    const r = render(
      <>
        <CardFace card={tenHearts} />
        <CardFace card={queenSpades} size="sm" />
        <CardBack />
      </>
    );
    const labels = r.root.findAll((n) => typeof n.type === "string" && n.props.accessibilityLabel).map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(expect.arrayContaining(["dziesiątka kier", "dama pik", "zakryta karta"]));
    expect(textOf(r)).toContain("10");
    expect(textOf(r)).not.toContain("Q");
  });

  it("a number card has as many pips as its number, inside the card, half of them turned", () => {
    for (let rank = 2; rank <= 10; rank++) {
      const pips = pipsOf(rank);
      expect(pips).toHaveLength(rank);
      expect(new Set(pips.map((p) => `${p.x},${p.y}`)).size).toBe(rank);
      for (const p of pips) {
        // Clear of the corners' strips (48 units each) and of the edges.
        expect(p.x - 19).toBeGreaterThanOrEqual(48);
        expect(p.x + 19).toBeLessThanOrEqual(152);
        expect(p.y).toBeGreaterThan(30);
        expect(p.y).toBeLessThan(260);
      }
    }
    expect(pipsOf(12)).toEqual([]);
    expect(pipsOf(14)).toEqual([]);
  });

  it("draws every card in every size and deck; big ones with both corners", () => {
    const images = (r: ReactTestRenderer) => r.root.findAll((n) => (n.type as unknown) === Image).length;
    for (const size of Object.keys(CARD_DIM) as CardSize[])
      for (let c = 0; c < 52; c++) {
        const r = render(<CardFace card={c} size={size} deck={DECKS[c % DECKS.length]} />);
        const letters = r.root.findAllByType(Text).map((n) => n.props.children);
        const small = size === "sm" || size === "xs";
        expect(letters).toEqual(small ? [rankLabel(c)] : [rankLabel(c), rankLabel(c)]);
        if (small) expect(images(r)).toBe(1);
        else expect(images(r)).toBe(2 + (c < 36 ? (c >> 2) + 2 : c < 48 ? 1 : 4));
        act(() => r.unmount());
      }
    for (const b of BACKS) expect(images(render(<CardBack back={b} />))).toBe(1);
  });

  it("an ace winks: the eye alone changes", () => {
    const eye = (wink: boolean) => render(<CardFace card={cardOf(14, 0)} size="xxl" wink={wink} />).root.findAll((n) => (n.type as unknown) === Image);
    expect(eye(true)).toHaveLength(eye(false).length);
  });

  it("wide letters get a smaller size in every language", () => {
    for (const s of Object.values(DICTIONARIES))
      for (const rank of [11, 12, 13, 14]) {
        const { size } = rankSize(rankLabel(cardOf(rank, 0), s));
        expect(size).toBe(["W", "Д", "Q"].includes(rankLabel(cardOf(rank, 0), s)) ? 41 : 52);
      }
    expect(rankSize("10").size).toBeLessThan(rankSize("9").size);
  });
});

describe("Portrait", () => {
  it("splits copy numbers", () => {
    expect(splitCopy("Hrabia II")).toEqual({ base: "Hrabia", copy: "II" });
    expect(splitCopy("Hrabia")).toEqual({ base: "Hrabia", copy: "" });
    expect(splitCopy("Ola VIII")).toEqual({ base: "Ola", copy: "VIII" });
    expect(splitCopy("Pan Kowalski")).toEqual({ base: "Pan Kowalski", copy: "" });
  });

  const source = (el: React.ReactElement) => render(el).root.findAll((n) => (n.type as unknown) === Image)[0]?.props.source;

  it("draws the initial and the copy badge without a portrait", () => {
    const r = render(<Portrait name="Gość III" size={48} color="#B9D86A" />);
    const t = textOf(r);
    expect(t).toContain("G");
    expect(t).toContain("III");
  });

  it("draws a character's portrait", () => {
    const r = render(<Portrait name="Hattie II" persona="hela" size={48} color="#B9D86A" />);
    expect(r.root.findAll((n) => n.props.source !== undefined).length).toBeGreaterThan(0);
    expect(textOf(r)).toContain("II");
    // A person who happens to be called Hela is not the character.
    expect(source(<Portrait name="Hela" size={48} />)).toBeUndefined();
    expect(source(<Portrait name="X" persona="nobody" size={48} />)).toBeUndefined();
  });
});

describe("faces", () => {
  it("every character has five drawings of its own, in both sizes", () => {
    for (const set of [PEOPLE, PEOPLE_SMALL]) {
      expect(Object.keys(set).sort()).toEqual(PERSONAS.map((p) => p.id).sort());
      for (const p of PERSONAS) expect(Object.keys(set[p.id])).toEqual([...FACES]);
    }
    const dir = path.join(__dirname, "../../../assets/people");
    for (const p of PERSONAS)
      for (const f of FACES)
        for (const sm of ["", "-sm"]) {
          const file = fs.readFileSync(path.join(dir, `${p.id}-${f}${sm}.webp`));
          expect(file.toString("latin1", 8, 12)).toBe("WEBP");
        }
    // The table of files names the right ones (no copy-paste slips).
    const code = fs.readFileSync(path.join(__dirname, "../people.ts"), "utf8");
    const named = [...code.matchAll(/^ {4}(\w+): require\("[^"]*\/(\w+)-(\w+?)(-sm)?\.webp"\)/gm)];
    expect(named).toHaveLength(PERSONAS.length * FACES.length * 2);
    expect(named.filter((m) => m[1] !== m[3])).toEqual([]);
    expect(new Set(named.map((m) => m[2] + m[3] + (m[4] ?? ""))).size).toBe(named.length);
  });

  it("my eye shuts after a fura; the small drawings serve the lists", () => {
    const rendered = (el: React.ReactElement) => render(el).root.findAll((n) => (n.type as unknown) === Image)[0].props.source;
    expect(rendered(<Portrait name="Ty" me size={40} />)).toBe(YOU_SMALL.open);
    expect(rendered(<Portrait name="Ty" me size={40} face="bust" />)).toBe(YOU_SMALL.shut);
    expect(rendered(<Portrait name="Ty" me size={80} />)).toBe(YOU.open);
    expect(rendered(<Portrait name="Ola" persona="ola" size={40} face="wow" />)).toBe(PEOPLE_SMALL.ola.wow);
    expect(rendered(<Portrait name="Ola" persona="ola" size={80} />)).toBe(PEOPLE.ola.calm);
  });
});

describe("the corner letter", () => {
  it("an accented letter (Hungarian Á) gets room above and keeps its place", () => {
    const plain = rankLine("A", 20);
    const accented = rankLine("Á", 20);
    expect(plain).toEqual({ fontSize: 20, lineHeight: 22, marginTop: 0 });
    expect(accented.lineHeight).toBeGreaterThan(plain.lineHeight);
    // The extra line height is pulled back up: the index takes no more room.
    expect(accented.lineHeight + accented.marginTop).toBe(plain.lineHeight);
  });
});

describe("segmented rows", () => {
  it("one row up to four options, then rows of four with empty cells at the end", () => {
    expect(segmentRows([1, 2, 3])).toEqual([[1, 2, 3]]);
    expect(segmentRows([1, 2, 3, 4])).toEqual([[1, 2, 3, 4]]);
    // Seven rule sets: 4 + 3 (and one empty cell, so all keep one width).
    expect(segmentRows([1, 2, 3, 4, 5, 6, 7])).toEqual([
      [1, 2, 3, 4],
      [5, 6, 7, null],
    ]);
    expect(segmentRows([1, 2, 3, 4, 5], 3)).toEqual([
      [1, 2, 3],
      [4, 5, null],
    ]);
  });
});

describe("ErrorBoundary", () => {
  it("shows a way back instead of closing the app", async () => {
    const quiet = [jest.spyOn(console, "error").mockImplementation(() => {}), jest.spyOn(console, "warn").mockImplementation(() => {})];
    let broken = true;
    function Screen() {
      if (broken) throw new Error("boom");
      return <Text>Lobby</Text>;
    }
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(
        <ErrorBoundary>
          <Screen />
        </ErrorBoundary>
      );
    });
    expect(JSON.stringify(r.toJSON())).toContain("Coś poszło nie tak");
    broken = false;
    await act(async () => r.root.findAll((n) => n.props.testID === "crash-back" && typeof n.props.onPress === "function")[0].props.onPress());
    expect(JSON.stringify(r.toJSON())).toContain("Lobby");
    quiet.forEach((x) => x.mockRestore());
  });
});
