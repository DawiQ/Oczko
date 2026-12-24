// Smoke test of the whole app: the lobby with its tabs, a whole match at the
// table (bots decide at once), back to the lobby, resuming a saved game.
import { Animated, BackHandler, Text } from "react-native";
import { act, create as mount, type ReactTestRenderer } from "react-test-renderer";

// Animations finish at once (the flow is tested here, not the motion).
const instant = () =>
  ({ start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }), stop() {}, reset() {} }) as unknown as Animated.CompositeAnimation;
Object.assign(Animated, { timing: instant, spring: instant, loop: instant, parallel: instant });

// Whole matches through the UI: generous time when the suite runs in parallel.
jest.setTimeout(60000);

// Android "back": the handlers the app registers, newest first.
const backHandlers: (() => boolean)[] = [];
jest.spyOn(BackHandler, "addEventListener").mockImplementation((_e, h) => {
  backHandlers.unshift(h as () => boolean);
  return { remove: () => backHandlers.splice(backHandlers.indexOf(h as () => boolean), 1) };
});
const pressBack = (): boolean => {
  for (const h of [...backHandlers]) if (h()) return true;
  return false;
};

/* eslint-disable import/first */
import App from "../../App";
import { threshold } from "../ai/policies";
import { INSTANT } from "../game/pace";
import { memoryKV, type KV } from "../storage/kv";
import { ONBOARDING_KEY } from "../storage/onboarding";
import { loadSavedGame } from "../storage/save";
import { loadStats } from "../storage/stats";

// Every screen is taken down after its test: the table has timers (a remark
// disappears by itself).
const mounted: ReactTestRenderer[] = [];
const create = (el: React.ReactElement) => {
  const r = mount(el);
  mounted.push(r);
  return r;
};
afterEach(() => act(() => mounted.splice(0).forEach((r) => r.unmount())));
/* eslint-enable import/first */

const textOf = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) => n.props.children as unknown)
    .flat(3)
    .filter((c) => typeof c === "string" || typeof c === "number")
    .join(" | ");

const button = (r: ReactTestRenderer, label: string) =>
  r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function" && !n.props.disabled)[0];

const asks = (r: ReactTestRenderer) => r.root.findAll((n) => n.props.testID === "trainer-ask" && typeof n.props.onPress === "function")[0];

const settle = () =>
  act(async () => {
    for (let i = 0; i < 30; i++) await new Promise((res) => setTimeout(res, 0));
  });

async function press(r: ReactTestRenderer, label: string) {
  const b = button(r, label);
  if (!b) throw new Error(`no button "${label}" in: ${textOf(r).slice(0, 400)}`);
  await act(async () => {
    b.props.onPress();
  });
  await settle();
}

/** Storage of someone past the onboarding. */
const onboarded = () => memoryKV({ [ONBOARDING_KEY]: JSON.stringify({ v: 1, done: true }) });

async function renderApp(kv: KV = onboarded(), services: Partial<React.ComponentProps<typeof App>> = {}): Promise<ReactTestRenderer> {
  let r!: ReactTestRenderer;
  await act(async () => {
    r = create(<App kv={kv} pace={INSTANT} sleep={() => Promise.resolve()} decide={async (_s, v, rng) => threshold(17)(v, rng)} {...services} />);
  });
  await settle();
  return r;
}

/** From the lobby: a new game (over an unfinished one too). */
async function deal(r: ReactTestRenderer) {
  if (button(r, "Od nowa")) await press(r, "Od nowa");
  await press(r, "Rozdaj karty");
}

/** Adds a chair for a character (its button in the sheet comes last). */
async function seat(r: ReactTestRenderer, label: string) {
  await press(r, "Dostaw krzesło");
  const all = r.root.findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === "function");
  await act(async () => all[all.length - 1].props.onPress());
  await settle();
}
const heads = (r: ReactTestRenderer) => new Set(r.root.findAll((n) => /^seat-\d$/.test(n.props.testID ?? "")).map((n) => n.props.testID)).size;

/** Plays at the table until the match ends: stands at 15+, next round. */
async function playToEnd(r: ReactTestRenderer) {
  for (let i = 0; i < 400; i++) {
    if (button(r, "Rewanż")) return;
    if (button(r, "Następna runda")) await press(r, "Następna runda");
    else if (button(r, "Pokaż wynik")) await press(r, "Pokaż wynik");
    else if (button(r, "Starczy")) {
      const m = /masz (\d+)/.exec(textOf(r));
      await press(r, m && Number(m[1]) < 15 && button(r, "Dobieram") ? "Dobieram" : "Starczy");
    } else if (button(r, "Pokaż wynik")) await press(r, "Pokaż wynik");
    else if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    else await settle();
  }
  throw new Error(`the match did not end: ${textOf(r).slice(0, 300)}`);
}

const freeStore = {
  available: true,
  codeFlow: "none" as const,
  isPro: async () => false,
  sync: async () => ({ active: false, expires: null, renews: false }),
  redeem: async () => false,
  plans: async () => [],
  purchase: async () => "error" as const,
  restore: async () => false,
  manage: async () => "none" as const,
  onChange: () => () => {},
};
const noAdsHere = { available: false, showRewarded: async () => false, privacyOptions: async () => "notRequired" as const };

describe("Oczko Pro limits (a free player)", () => {
  it("the settings say when there is nothing to manage or to consent to", async () => {
    const answers = { ads: "notRequired" as "notRequired" | "failed", manage: "none" as "none" | "failed" };
    const ads = { ...noAdsHere, available: true, privacyOptions: async () => answers.ads };
    const free = await renderApp(onboarded(), { store: freeStore, ads });
    await press(free, "Ustawienia");
    await press(free, "Prywatność reklam");
    expect(textOf(free)).toContain("nie ma tu nic do ustawienia");
    answers.ads = "failed";
    await press(free, "Prywatność reklam");
    expect(textOf(free)).toContain("Nie udało się otworzyć formularza");
    const pro = await renderApp(onboarded(), { store: { ...freeStore, isPro: async () => true, manage: async () => answers.manage }, ads });
    await press(pro, "Ustawienia");
    expect(textOf(pro)).toContain("zarządzaj subskrypcją");
    await press(pro, "Oczko Pro");
    expect(textOf(pro)).toContain("nie ma subskrypcji do zarządzania");
    answers.manage = "failed";
    await press(pro, "Oczko Pro");
    expect(textOf(pro)).toContain("Nie udało się otworzyć sklepu");
  });

  it("one table of 7–8 a day, then the limit sheet", async () => {
    const kv = onboarded();
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<App kv={kv} store={freeStore} ads={noAdsHere} pace={INSTANT} sleep={() => Promise.resolve()} decide={async (_s, v, rng) => threshold(17)(v, rng)} />);
    });
    await settle();
    for (let i = 0; i < 3; i++) await seat(r, "Zosia. Początki");
    expect(heads(r)).toBe(6);
    await deal(r);
    expect(textOf(r)).toContain("Runda 1");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await settle();
    await press(r, "Od nowa");
    expect(heads(r)).toBe(6); // the choices are remembered
    await press(r, "Rozdaj karty");
    // Today's free big table is used: the limit sheet, no game started.
    expect(textOf(r)).toContain("Stół dla 7–8 osób");
    expect(heads(r)).toBe(6);
    act(() => r.unmount());
  });

  it("cancelling the confirm over a saved game keeps today's big table", async () => {
    const kv = onboarded();
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<App kv={kv} store={freeStore} ads={noAdsHere} pace={INSTANT} sleep={() => Promise.resolve()} decide={async (_s, v, rng) => threshold(17)(v, rng)} />);
    });
    await settle();
    // A saved game of 4.
    await deal(r);
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await settle();
    expect(await loadSavedGame(kv)).not.toBeNull();
    // A table of 7 over it: cancel the confirm (its backdrop).
    await press(r, "Od nowa");
    for (let i = 0; i < 3; i++) await seat(r, "Zosia. Początki");
    await press(r, "Rozdaj karty");
    expect(textOf(r)).toContain("Masz niedokończoną partię");
    const closes = r.root.findAll((n) => n.props.accessibilityLabel === "Zamknij" && typeof n.props.onPress === "function");
    await act(async () => closes[closes.length - 1].props.onPress());
    await settle();
    const used = async () => JSON.parse((await kv.get("oczko.premium.v1")) ?? "{}").bigTablesUsed ?? 0;
    expect(await used()).toBe(0);
    // Confirmed: now it is spent.
    await press(r, "Rozdaj karty");
    const ok = r.root.findAll((n) => typeof n.props.onPress === "function" && textOf({ root: n } as ReactTestRenderer) === "Zacznij nową");
    await act(async () => ok[ok.length - 1].props.onPress());
    await settle();
    expect(textOf(r)).toContain("Runda 1");
    expect(await used()).toBe(1);
    act(() => r.unmount());
  });

  it("the trainer's daily hints run out", async () => {
    const kv = memoryKV({
      [ONBOARDING_KEY]: JSON.stringify({ v: 1, done: true }),
      "oczko.settings.v1": JSON.stringify({ v: 1, sound: true, haptics: true, pace: "normal", trainer: true }),
      "oczko.premium.v1": JSON.stringify({ v: 1, day: "2000-01-01", hintsUsed: 0, analysesUsed: 0, bigTablesUsed: 0, bonusHints: 0, bonusAnalyses: 0, bonusBigTables: 0, trials: {} }),
    });
    let r!: ReactTestRenderer;
    await act(async () => {
      r = create(<App kv={kv} store={freeStore} ads={noAdsHere} pace={INSTANT} sleep={() => Promise.resolve()} decide={async (_s, v, rng) => threshold(17)(v, rng)} />);
    });
    await settle();
    await deal(r);
    let locked = false;
    for (let i = 0; i < 300 && !locked; i++) {
      if (button(r, "Rozumiem")) await press(r, "Rozumiem");
      if (textOf(r).includes("dzisiejsze podpowiedzi wykorzystane")) locked = true;
      else if (button(r, "Następna runda")) await press(r, "Następna runda");
      else if (asks(r)) {
        // Nothing is spent until the player asks.
        const left = Number(/dziś zostało: (\d)/.exec(textOf(r))![1]);
        expect(JSON.parse((await kv.get("oczko.premium.v1"))!).hintsUsed).toBe(3 - left);
        await act(async () => asks(r).props.onPress());
        await settle();
        expect(textOf(r)).toContain("Szansa na furę");
        await press(r, "Starczy");
      } else if (button(r, "Dobieram")) await press(r, "Dobieram");
      else if (button(r, "Starczy")) await press(r, "Starczy");
      else await settle();
    }
    expect(locked).toBe(true);
    expect(JSON.parse((await kv.get("oczko.premium.v1"))!).hintsUsed).toBe(3);
    act(() => r.unmount());
  });
});

describe("App", () => {
  it("starts in the lobby with the tab bar", async () => {
    const r = await renderApp();
    const t = textOf(r);
    for (const x of ["Dziś gramy", "Rozdaj karty", "Ola", "Hela", "Marek", "Ze znajomymi", "Trening", "Jak grasz u siebie", "Stół", "Profil", "Zasady"]) expect(t).toContain(x);
    expect(t).not.toContain("Niedokończona partia");
    const selected = r.root.findAll((n) => n.props.accessibilityRole === "tab" && n.props.accessibilityState?.selected);
    expect(selected[0]?.props.accessibilityLabel).toBe("Stół");
  });

  it("opens a screen from the lobby and comes back with the back button", async () => {
    const r = await renderApp();
    await press(r, "Ze znajomymi przez Wi‑Fi");
    expect(textOf(r)).toContain("Załóż stół");
    await press(r, "Wróć");
    expect(textOf(r)).toContain("Ze znajomymi");
  });

  it("switches tabs; Android back goes to the screen's tab, then to the lobby, then leaves", async () => {
    const r = await renderApp();
    await press(r, "Zasady");
    expect(textOf(r)).not.toContain("Dziś gramy");
    await press(r, "Stół");
    await press(r, "Ze znajomymi przez Wi‑Fi");
    await act(async () => void pressBack());
    await settle();
    expect(textOf(r)).toContain("Dziś gramy");
    await press(r, "Profil");
    let handled = false;
    await act(async () => {
      handled = pressBack();
    });
    expect(handled).toBe(true);
    await act(async () => {
      handled = pressBack();
    });
    expect(handled).toBe(false); // the system closes the app
  });

  it("onboarding → new game → a whole match → lobby → resume", async () => {
    const kv = memoryKV();
    const r = await renderApp(kv);
    expect(textOf(r)).toContain("Jak grasz u siebie?");
    await press(r, "Gotowe");
    expect(textOf(r)).toContain("Dziś gramy");
    await deal(r);
    expect(textOf(r)).toContain("Runda 1");
    await playToEnd(r);
    expect(textOf(r)).toMatch(/Partia dla Ciebie!|Partię wygrywa/);
    const stats = await loadStats(kv);
    expect(stats.matches).toBe(1);
    expect(stats.rounds).toBeGreaterThan(0);
    expect(await loadSavedGame(kv)).toBeNull();
    await press(r, "Do lobby");
    expect(textOf(r)).toContain("Dziś gramy");
    expect(textOf(r)).not.toContain("Niedokończona partia");
    // The match is in the history, with its replay.
    await press(r, "Historia");
    const row = r.root.findAll((n) => typeof n.props.accessibilityLabel === "string" && /^(Partia dla Ciebie|Wygrywa)/.test(n.props.accessibilityLabel) && typeof n.props.onPress === "function")[0];
    expect(row).toBeDefined();
    await act(async () => row.props.onPress());
    await settle();
    expect(textOf(r)).toContain("Runda 1 — rozdanie");
    await act(async () => void pressBack());
    await act(async () => void pressBack());
    await settle();
    // A new game, left in the middle and resumed.
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await settle();
    expect(textOf(r)).toContain("Niedokończona partia");
    await press(r, "Gramy dalej");
    expect(textOf(r)).toContain("Runda");
    // The onboarding does not come back.
    const again = await renderApp(kv);
    expect(textOf(again)).not.toContain("Jak grasz u siebie?");
  });

  it("the tutorial: only the expected button works, then a real game", async () => {
    const r = await renderApp(memoryKV());
    await press(r, "Pokaż mi zasady na przykładzie");
    for (let i = 0; i < 20 && !button(r, "Zagraj partię"); i++) {
      const hit = button(r, "Dobieram");
      const stand = button(r, "Starczy");
      expect(!!hit && !!stand).toBe(false); // never both
      if (hit) await press(r, "Dobieram");
      else if (stand) await press(r, "Starczy");
      else await settle();
    }
    expect(textOf(r)).toContain("Tak się gra w Oczko!");
    await press(r, "Zagraj partię");
    expect(textOf(r)).toContain("Dziś gramy");
  });

  it("the rules from the table's menu, then back to the same game", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    const before = JSON.parse((await kv.get("oczko.save.v1"))!).match.round.hands;
    await press(r, "Menu");
    await press(r, "Zasady");
    expect(textOf(r)).toContain("Wartości kart");
    await act(async () => void pressBack());
    await settle();
    expect(textOf(r)).toContain("Runda 1");
    expect(JSON.parse((await kv.get("oczko.save.v1"))!).match.round.hands).toEqual(before);
  });

  it("a game left through the rules and the tutorial is not replaced without asking", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    const seed = async () => (await loadSavedGame(kv))?.setup.seed;
    const mine = await seed();
    await press(r, "Menu");
    await press(r, "Zasady");
    await press(r, "Pokaż na przykładzie");
    for (let i = 0; i < 20 && !button(r, "Zagraj partię"); i++) {
      if (button(r, "Dobieram")) await press(r, "Dobieram");
      else if (button(r, "Starczy")) await press(r, "Starczy");
      else await settle();
    }
    await press(r, "Zagraj partię");
    await press(r, "Rozdaj karty");
    expect(textOf(r)).toContain("Masz niedokończoną partię");
    expect(await seed()).toBe(mine);
  });

  it("a finished game (also a resumed one) does not count as unfinished; its badges are shown once", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await settle();
    await press(r, "Gramy dalej");
    await playToEnd(r);
    const badges = () => textOf(r).match(/Nowa odznaka: [^|]+/g) ?? [];
    const first = badges();
    await press(r, "Rewanż");
    await playToEnd(r);
    for (const b of first) expect(badges()).not.toContain(b);
    await press(r, "Do lobby");
    expect(textOf(r)).not.toContain("Niedokończona partia");
    await deal(r);
    expect(textOf(r)).not.toContain("Masz niedokończoną partię");
    expect(textOf(r)).toContain("Runda 1");
  });

  it("the mode of the house rules is the mode of the next new game", async () => {
    const r = await renderApp();
    await press(r, "Jak grasz u siebie. W 2, D 3, K 4 · 52 karty · Perskie oczko · As za 11");
    await press(r, "Z bankierem, każdy gra z bankiem");
    await press(r, "Zapisz");
    const on = r.root.findAll((n) => n.props.accessibilityRole === "radio" && n.props.accessibilityState?.checked).map((n) => n.props.accessibilityLabel);
    expect(on).toContain("Z bankierem");
    expect(on).not.toContain("Rodzinne");
  });

  it("settings and house rules from the lobby", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await press(r, "Ustawienia");
    expect(textOf(r)).toContain("Tempo rywali");
    await press(r, "Jak grasz u siebie");
    await press(r, "Z bankierem, każdy gra z bankiem");
    await press(r, "Zapisz");
    expect(textOf(r)).toContain("W 2, D 3, K 4 · 52 karty");
    expect(JSON.parse((await kv.get("oczko.rules.v1"))!).mode).toBe("bank");
  });

  it("leaves a game and resumes it from the lobby", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await settle();
    expect(textOf(r)).toContain("Niedokończona partia");
    await press(r, "Gramy dalej");
    expect(textOf(r)).toContain("Runda");
    expect(button(r, "Menu")).toBeDefined();
  });

  it("another game over an unfinished one: Android back returns to it first", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await press(r, "Od nowa");
    expect(textOf(r)).toContain("Dziś gramy");
    let handled = false;
    await act(async () => {
      handled = pressBack();
    });
    await settle();
    expect(handled).toBe(true);
    expect(textOf(r)).toContain("Niedokończona partia");
    expect(await loadSavedGame(kv)).not.toBeNull();
    await act(async () => {
      handled = pressBack();
    });
    expect(handled).toBe(false);
  });

  it("another game being set up survives a visit to the house rules", async () => {
    const r = await renderApp();
    await deal(r);
    if (button(r, "Rozumiem")) await press(r, "Rozumiem");
    await press(r, "Menu");
    await press(r, "Wyjdź do lobby");
    await press(r, "Od nowa");
    await press(r, "Jak grasz u siebie. W 2, D 3, K 4 · 52 karty · Perskie oczko · As za 11");
    await press(r, "Zapisz");
    expect(textOf(r)).toContain("Dziś gramy");
    expect(textOf(r)).not.toContain("Niedokończona partia");
  });

  it("training is switched on at the table: the trainer plays along, nothing is counted", async () => {
    const kv = onboarded();
    const r = await renderApp(kv);
    expect(textOf(r)).toContain("Do ilu punktów");
    await press(r, "Trening");
    expect(textOf(r)).not.toContain("Do ilu punktów");
    await deal(r);
    expect((await loadSavedGame(kv))?.setup.mode).toBe("training");
    expect(textOf(r)).toContain("trening");
  });
});
