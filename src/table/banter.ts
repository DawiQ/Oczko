// The rivals' faces and remarks. They follow only from what the table shows to
// everyone: this file works on `Seen` — who holds how many cards, who stopped,
// whose cards are face up — never on cards, totals or a hidden fura. So neither
// a face nor a remark (nor its absence) can give a hand away.
import type { Line } from "../ai/personas";
import { splitmix32 } from "../engine/rng";
import type { RoundEvent, RoundResult, SeatStatus } from "../engine/round";
import type { GameSnapshot, Phase } from "../game/TableGame";
import type { Face } from "../ui/people";

export interface SeenSeat {
  seat: number;
  bot: boolean;
  cards: number;
  /** As the table shows it: a hidden fura is "stood". */
  status: SeatStatus;
  persian: boolean;
  thinking: boolean;
}

export interface Seen {
  phase: Phase;
  roundNo: number;
  seats: SeenSeat[];
  /** What happened, without the cards. */
  events: { id: number; t: RoundEvent["t"]; seat: number | null }[];
}

export function seenOf(snap: GameSnapshot): Seen {
  return {
    phase: snap.phase,
    roundNo: snap.roundNo,
    seats: snap.seats.map((x) => ({
      seat: x.seat,
      bot: x.persona !== null,
      cards: x.cards,
      // My own hidden fura is known to me alone: the rivals do not see it either.
      status: x.seat === snap.me && x.status === "bust" && !snap.rules.bustRevealed ? "stood" : x.status,
      persian: x.persian,
      thinking: x.thinking,
    })),
    events: snap.lastEvents.map(({ id, event }) => ({ id, t: event.t, seat: "seat" in event ? event.seat : null })),
  };
}

export interface Said {
  /** Grows with every remark (animations). */
  id: number;
  seat: number;
  line: Line;
}

export interface BanterState {
  readonly said: Said | null;
  /** Whose perskie oczko the table is marvelling at. */
  readonly persian: number | null;
}

export const QUIET: BanterState = Object.freeze({ said: null, persian: null });

/** A number in [0, 1) from the table's salt and public numbers. */
function roll(salt: number, a: number, b: number): number {
  return splitmix32((salt ^ Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 1, 0x85ebca6b)) >>> 0) / 2 ** 32;
}

/** How often a rival comments on its ordinary moves. */
const CHANCE = { hit: 0.35, stand: 0.5 };

/** A remark's weight: a heavier one may interrupt a lighter one. */
const WEIGHT: Record<Line, number> = { hit: 1, stand: 1, hello: 2, yours: 2, win: 2, wow: 3, bust: 3 };

/** The face of a rival during the round. */
export function faceOf(seat: SeenSeat, state: BanterState): Face {
  if (seat.status === "bust") return "bust";
  if (seat.persian) return "win";
  if (state.persian !== null) return "wow";
  if (state.said?.seat === seat.seat && state.said.line === "hello") return "win";
  // The same after every card, good or bad.
  return seat.thinking ? "think" : "calm";
}

/** A face after a round, from its result (also in replays). */
export function roundFace(result: RoundResult, seat: number): Face {
  return result.points[seat] > 0 ? "win" : result.values[seat].bust ? "bust" : "calm";
}

/** Everyone's face once the round is over (all hands are face up). */
export function endFace(snap: GameSnapshot, seat: number): Face {
  if (snap.phase === "matchEnd" && snap.winner !== null) return seat === snap.winner ? "win" : "calm";
  return snap.result ? roundFace(snap.result, seat) : "calm";
}

/** Who has the last word on a round or a match: a rival who scored, or one
 *  who congratulates a person; nobody when nobody scored. */
export function lastWord(snap: GameSnapshot, salt: number): { seat: number; line: Line } | null {
  if (!snap.result) return null;
  const bots = snap.seats.filter((x) => x.persona !== null).map((x) => x.seat);
  const pick = (from: number[]) => from[Math.floor(roll(salt, snap.roundNo, 7) * from.length)];
  const decided = snap.phase === "matchEnd" ? snap.winner : null;
  const winners = decided !== null ? [decided] : snap.result.points.flatMap((p, i) => (p > 0 ? [i] : []));
  if (winners.length === 0 || bots.length === 0) return null;
  const proud = winners.filter((w) => bots.includes(w));
  if (proud.length > 0) return { seat: pick(proud), line: "win" };
  // At the end of a match the best of the rivals speaks (it is on the podium).
  const best = Math.max(...bots.map((b) => snap.scores[b]));
  return { seat: pick(decided !== null ? bots.filter((b) => snap.scores[b] === best) : bots), line: "yours" };
}

export interface BanterDeps {
  /** Remarks at all (the setting "Odzywki rywali"); the faces stay. */
  say: boolean;
  /** Varies who speaks and when (not derived from the game's seed). */
  salt: number;
  now?: () => number;
  /** Runs `fn` after `ms`; returns a function that cancels it. */
  later?: (fn: () => void, ms: number) => () => void;
}

/** How long a remark stays, and after what time an equal one may replace it (ms). */
export const HOLD_MS = 1700;
const LEAST_MS = 1100;
/** Silence after a remark before the next ordinary one (ms). */
const GAP_MS = 500;

const defaultLater = (fn: () => void, ms: number) => {
  const t = setTimeout(fn, ms);
  return () => clearTimeout(t);
};

/** Turns the table's snapshots into at most one remark at a time. */
export class Banter {
  private state: BanterState = QUIET;
  private readonly listeners = new Set<() => void>();
  private readonly deps: Required<BanterDeps>;
  private lastEvent: number | null = null;
  private phase: Phase | null = null;
  private round = 0;
  /** "Pokaż wynik": no remarks until the next round. */
  private muted = false;
  /** Whose fura has been commented on (it may be announced and shown). */
  private furas = new Set<number>();
  private wow: number | null = null;
  private count = 0;
  private saidAt = 0;
  private endedAt = -Infinity;
  private cancel: (() => void) | null = null;

  constructor(deps: BanterDeps) {
    this.deps = { now: Date.now, later: defaultLater, ...deps };
  }

  get = (): BanterState => this.state;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  feed(seen: Seen): void {
    const first = this.lastEvent === null;
    const last = this.lastEvent ?? Infinity; // what happened before the table opened is not news
    const fresh = seen.events.filter((e) => e.id > last);
    this.lastEvent = Math.max(this.lastEvent ?? 0, ...seen.events.map((e) => e.id));
    const newMatch = seen.roundNo === 1 && seen.phase === "dealing" && (first || this.phase === "matchEnd");
    if (seen.roundNo !== this.round || (seen.phase === "dealing" && this.phase !== "dealing")) {
      this.muted = false;
      this.furas.clear();
      this.wow = null;
      this.set(QUIET);
    }
    this.round = seen.roundNo;
    this.phase = seen.phase;
    if (seen.phase === "roundEnd" || seen.phase === "matchEnd") {
      this.wow = null;
      this.set(QUIET); // the panel has the last word
      return;
    }
    const bots = seen.seats.filter((x) => x.bot).map((x) => x.seat);
    const some = (from: number[], n: number) => from[Math.floor(roll(this.deps.salt, seen.roundNo, n) * from.length)];
    if (newMatch && bots.length > 0) this.speak(some(bots, 1), "hello");
    let best: { seat: number; line: Line } | null = null;
    for (const e of fresh) {
      if (e.t === "persian" && e.seat !== null) {
        const others = bots.filter((b) => b !== e.seat && seen.seats[b].status !== "bust");
        this.wow = others.length > 0 ? some(others, 2) : null;
        this.dispose(); // the remark before must not end this
        this.set({ said: null, persian: e.seat });
        continue;
      }
      const line = this.lineFor(e, seen);
      if (line && (best === null || WEIGHT[line] >= WEIGHT[best.line])) best = { seat: e.seat!, line };
    }
    if (best && this.state.persian === null) this.speak(best.seat, best.line);
  }

  /** "Perskie oczko!" is off the screen: now someone can marvel at it. */
  persianShown(): void {
    if (this.state.persian === null) return;
    const seat = this.wow;
    this.wow = null;
    if (seat !== null) this.speak(seat, "wow");
    if (this.state.said?.line !== "wow") this.wait(); // the faces alone
  }

  /** "Pokaż wynik": straight to the end, without remarks. */
  mute(): void {
    this.muted = true;
    this.wow = null;
    this.set(QUIET);
  }

  dispose(): void {
    this.cancel?.();
    this.cancel = null;
  }

  private lineFor(e: Seen["events"][number], seen: Seen): Line | null {
    const seat = e.seat === null ? null : seen.seats[e.seat];
    if (!seat?.bot) return null;
    const luck = roll(this.deps.salt, seen.roundNo, e.id + 10);
    switch (e.t) {
      case "hit":
        return seat.cards > 2 && luck < CHANCE.hit ? "hit" : null;
      case "stand":
        return luck < CHANCE.stand ? "stand" : null;
      case "bust":
      case "reveal":
        // A hidden fura is news only once its cards are shown.
        if (seat.status !== "bust" || this.furas.has(seat.seat)) return null;
        this.furas.add(seat.seat);
        return "bust";
      default:
        return null;
    }
  }

  private speak(seat: number, line: Line): void {
    if (!this.deps.say || this.muted) return;
    const now = this.deps.now();
    const current = this.state.said;
    if (current) {
      if (WEIGHT[line] <= WEIGHT[current.line] && now - this.saidAt < LEAST_MS) return;
    } else if (WEIGHT[line] === 1 && now - this.endedAt < GAP_MS) return;
    this.saidAt = now;
    this.set({ said: { id: ++this.count, seat, line }, persian: this.state.persian });
    this.wait();
  }

  /** Back to quiet after a while. */
  private wait(): void {
    this.cancel?.();
    this.cancel = this.deps.later(() => {
      this.cancel = null;
      this.set(QUIET);
    }, HOLD_MS);
  }

  private set(next: BanterState): void {
    if (next === this.state) return;
    if (this.state.said && !next.said) this.endedAt = this.deps.now();
    if (next === QUIET) this.dispose();
    this.state = next;
    this.listeners.forEach((l) => l());
  }
}
