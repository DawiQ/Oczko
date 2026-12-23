// Wi‑Fi table protocol: newline-delimited JSON over a TCP connection.
//
// The host's phone runs the table (GameController): it deals, runs the bots
// and checks every move. A guest sends only "Dobieram" / "Starczy" and gets
// back its own view of the table (GameController.snapshotFor) — never another
// player's face-down cards, the stock or the seed. Everything a peer sends is
// untrusted: every message is parsed and checked here before anyone acts on it.
import { personaById, type PersonaId } from "../ai/personas";
import { pl, type Strings } from "../i18n/pl";
import { cleanChoice, type LookChoice } from "../premium/looks";
import { isCard } from "../engine/cards";
import { validateRules, type Rules } from "../engine/rules";
import type { GameSnapshot } from "../game/TableGame";
import type { GameMode } from "../game/setup";

/** Bumped on any incompatible change: older and newer apps refuse each other. */
/** 3: the two-aces rule has three values (rule sets, PLAN.md Etap 16).
 *  4: the 36-card deck and "bank draws to 17" (Etap 17).
 *  5: Pontoon rules and hands (Etap 18). */
export const PROTOCOL_VERSION = 5;
/** The port a table listens on (the next ones if taken). */
export const LAN_PORT = 47676;
/** A longer line is dropped (and the connection closed): no peer needs it. */
export const MAX_LINE = 128 * 1024;
export const MAX_NAME = 16;
/** Seats at a Wi‑Fi table (7–8 need the host's Oczko Pro). */
export const MAX_LAN_SEATS = 8;
export const FREE_LAN_SEATS = 4;
/** Quick reactions travel as ids; each phone shows them in its own language. */
export const REACTIONS = ["bravo", "oops", "faster", "goodGame"] as const;
export type Reaction = (typeof REACTIONS)[number];
const isReaction = (x: unknown): x is Reaction => REACTIONS.includes(x as Reaction);

/** A seat in the lobby before the deal. */
export type LobbySlot =
  | { kind: "host"; name: string }
  | { kind: "guest"; name: string; online: boolean }
  | { kind: "bot"; name: string; persona: PersonaId }
  | { kind: "open" };

export interface TableInfo {
  /** "Stół Oli". */
  name: string;
  rules: Rules;
  mode: GameMode;
  /** An Oczko Pro host's deck, felt and back: the whole table sees them. */
  looks?: LookChoice;
}

export type RefuseReason = "full" | "version" | "started" | "closed";

/** Who is at the table right now (per seat, for the viewer). */
export type Presence = "here" | "online" | "away" | "bot";

export interface LanInfo {
  presence: Presence[];
  /** The latest quick reaction, with a growing number. */
  reaction: { seq: number; seat: number; id: Reaction } | null;
  /** Seconds left for the seat on the move (a person at the table). */
  moveDeadline: number | null;
}

// ---- guest -> host ---------------------------------------------------------

export type GuestMsg =
  | { t: "hello"; v: number; name: string; token?: string }
  | { t: "move"; action: "hit" | "stand" }
  | { t: "react"; id: Reaction }
  | { t: "leave" }
  | { t: "ping" };

// ---- host -> guest ---------------------------------------------------------

export type HostMsg =
  | { t: "welcome"; v: number; token: string; table: TableInfo }
  | { t: "refuse"; reason: RefuseReason }
  | { t: "lobby"; slots: LobbySlot[]; you: number; table: TableInfo }
  | { t: "state"; snap: GameSnapshot; lan: LanInfo }
  | { t: "reject"; code: string }
  | { t: "closed"; reason: "host-left" | "removed" }
  | { t: "pong" };

export function encode(msg: GuestMsg | HostMsg): string {
  return JSON.stringify(msg) + "\n";
}

/** Splits a byte stream into lines (a message may arrive in pieces, or
 *  several in one piece). Returns null once a line grows past MAX_LINE. */
export class LineReader {
  private buf = "";
  push(chunk: string): string[] | null {
    // Only the new chunk is searched (a line sent byte by byte stays linear).
    if (!chunk.includes("\n")) {
      this.buf += chunk;
      return this.buf.length > MAX_LINE ? null : [];
    }
    const lines = (this.buf + chunk).split("\n");
    this.buf = lines.pop() ?? "";
    if (this.buf.length > MAX_LINE || lines.some((l) => l.length > MAX_LINE)) return null;
    return lines.filter((l) => l.trim().length > 0);
  }
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);

function parseLine(line: string): Record<string, unknown> | null {
  try {
    const x: unknown = JSON.parse(line);
    return isObj(x) && typeof x.t === "string" ? x : null;
  } catch {
    return null;
  }
}

/** A name someone typed: printable, trimmed, at most MAX_NAME characters. */
export function cleanName(raw: unknown, fallback: string = pl.lan.defaultGuest): string {
  if (typeof raw !== "string") return fallback;
  const s = Array.from(raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, "").trim())
    .slice(0, MAX_NAME)
    .join("")
    .trim();
  return s || fallback;
}

/** A guest's message, checked; null = malformed (ignored). A guest without
 *  a name gets the default one in the host's language. */
export function parseGuestMsg(line: string, s: Strings = pl): GuestMsg | null {
  const m = parseLine(line);
  if (!m) return null;
  switch (m.t) {
    case "hello":
      if (!isInt(m.v)) return null;
      return { t: "hello", v: m.v, name: cleanName(m.name, s.lan.defaultGuest), ...(typeof m.token === "string" && m.token.length <= 64 ? { token: m.token } : {}) };
    case "move":
      return m.action === "hit" || m.action === "stand" ? { t: "move", action: m.action } : null;
    case "react":
      return isReaction(m.id) ? { t: "react", id: m.id } : null;
    case "leave":
      return { t: "leave" };
    case "ping":
      return { t: "ping" };
    default:
      return null;
  }
}

const PHASES = ["dealing", "myTurn", "othersTurn", "bankTurn", "showdown", "roundEnd", "matchEnd"];
const STATUSES = ["waiting", "playing", "stood", "bust", "maxed"];
const cards = (x: unknown) => Array.isArray(x) && x.every(isCard);
const isBool = (x: unknown): x is boolean => typeof x === "boolean";
const isSpecial = (x: unknown) => x === null || x === "pontoon" || x === "fiveCard";
const isValue = (x: unknown) => isObj(x) && isInt(x.total) && isBool(x.soft) && isBool(x.bust) && isBool(x.persian) && isSpecial(x.special);

/** A round's result for `n` seats. */
function looksLikeResult(x: unknown, n: number): boolean {
  if (!isObj(x) || !Array.isArray(x.points) || x.points.length !== n || !x.points.every(isInt)) return false;
  if (!Array.isArray(x.values) || x.values.length !== n) return false;
  if (!x.values.every((v, i) => isObj(v) && v.seat === i && isInt(v.total) && isBool(v.bust) && isBool(v.persian) && isSpecial(v.special))) return false;
  return x.duels === undefined || (Array.isArray(x.duels) && x.duels.every((d) => isObj(d) && isSeat(d.seat, n) && ["player", "bank", "none"].includes(d.winner as string)));
}
const isSeat = (x: unknown, n: number) => isInt(x) && x >= 0 && x < n;

function looksLikeEvent(x: unknown, n: number): boolean {
  if (!isObj(x)) return false;
  if (x.t === "result") return looksLikeResult(x.result, n);
  if (!isSeat(x.seat, n)) return false;
  switch (x.t) {
    case "deal":
      return isInt(x.count);
    case "hit":
      return x.card === undefined || isCard(x.card);
    case "reveal":
      return cards(x.hand);
    default:
      return x.t === "stand" || x.t === "bust" || x.t === "persian" || x.t === "maxed";
  }
}

/** A snapshot from the host: everything the table draws from is there and in
 *  range (a broken or hostile host must not crash a guest). */
export function looksLikeSnapshot(x: unknown): x is GameSnapshot {
  if (!isObj(x) || !PHASES.includes(x.phase as string) || !isInt(x.roundNo) || !isInt(x.target)) return false;
  if (x.mode !== "match" && x.mode !== "single") return false;
  if (!validateRules(x.rules) || !Array.isArray(x.seats) || x.seats.length < 2 || x.seats.length > MAX_LAN_SEATS) return false;
  const n = x.seats.length;
  const seatOrNull = (s: unknown) => s === null || isSeat(s, n);
  if (!isSeat(x.me, n) || !seatOrNull(x.winner) || ![x.canSkip, x.canRematch, x.canReplay].every(isBool)) return false;
  if (!Array.isArray(x.scores) || x.scores.length !== n || !x.scores.every(isInt)) return false;
  if (!Array.isArray(x.lastEvents) || !x.lastEvents.every((e) => isObj(e) && isInt(e.id) && looksLikeEvent(e.event, n))) return false;
  // The end panels are drawn from the result.
  const ended = x.phase === "roundEnd" || x.phase === "matchEnd";
  if (x.result === null ? ended : !looksLikeResult(x.result, n)) return false;
  const v = x.view;
  if (!isObj(v) || !cards(v.myHand) || !isValue(v.myValue) || !STATUSES.includes(v.myStatus as string) || !isInt(v.stockLeft)) return false;
  if (!seatOrNull(v.turn) || !isSeat(v.dealer, n) || !seatOrNull(v.bank)) return false;
  if (((x.rules as Rules).mode === "bank") !== (v.bank !== null)) return false;
  if (!Array.isArray(v.legal) || !v.legal.every((a) => a === "hit" || a === "stand")) return false;
  if (!Array.isArray(v.others) || !v.others.every((o) => isObj(o) && isSeat(o.seat, n) && isInt(o.cards))) return false;
  return x.seats.every(
    (s, i) =>
      isObj(s) &&
      s.seat === i &&
      typeof s.name === "string" &&
      typeof s.color === "string" &&
      (s.persona === null || !!personaById(s.persona as string)) &&
      isInt(s.cards) &&
      s.cards >= 0 &&
      s.cards <= 52 &&
      isInt(s.score) &&
      STATUSES.includes(s.status as string) &&
      [s.persian, s.isBank, s.isDealer, s.thinking].every(isBool) &&
      (s.hand === undefined || cards(s.hand)) &&
      (s.value === undefined || isValue(s.value))
  );
}

function looksLikeTable(x: unknown): x is TableInfo {
  return isObj(x) && typeof x.name === "string" && validateRules(x.rules) !== null && (x.mode === "match" || x.mode === "single");
}

function looksLikeSlot(x: unknown): x is LobbySlot {
  if (!isObj(x)) return false;
  switch (x.kind) {
    case "host":
      return typeof x.name === "string";
    case "guest":
      return typeof x.name === "string" && typeof x.online === "boolean";
    case "bot":
      return typeof x.name === "string" && !!personaById(x.persona as string);
    case "open":
      return true;
    default:
      return false;
  }
}

function looksLikeLan(x: unknown): x is LanInfo {
  if (!isObj(x) || !Array.isArray(x.presence)) return false;
  if (!x.presence.every((p) => p === "here" || p === "online" || p === "away" || p === "bot")) return false;
  if (x.moveDeadline !== null && !isInt(x.moveDeadline)) return false;
  const r = x.reaction;
  return r === null || (isObj(r) && isInt(r.seq) && isInt(r.seat) && isReaction(r.id));
}

/** Only known look ids reach the table (anything else: the classic one). */
const withCleanLooks = (t: TableInfo): TableInfo => (t.looks === undefined ? t : { ...t, looks: cleanChoice(t.looks) });

/** The host's message, checked; null = malformed (ignored). */
export function parseHostMsg(line: string): HostMsg | null {
  const m = parseLine(line);
  if (!m) return null;
  switch (m.t) {
    case "welcome":
      return isInt(m.v) && typeof m.token === "string" && looksLikeTable(m.table) ? { t: "welcome", v: m.v, token: m.token, table: withCleanLooks(m.table) } : null;
    case "refuse":
      return m.reason === "full" || m.reason === "version" || m.reason === "started" || m.reason === "closed" ? { t: "refuse", reason: m.reason } : null;
    case "lobby":
      return Array.isArray(m.slots) && m.slots.length <= MAX_LAN_SEATS && m.slots.every(looksLikeSlot) && isInt(m.you) && looksLikeTable(m.table)
        ? { t: "lobby", slots: m.slots as LobbySlot[], you: m.you, table: withCleanLooks(m.table) }
        : null;
    case "state":
      return looksLikeSnapshot(m.snap) && looksLikeLan(m.lan) ? { t: "state", snap: m.snap, lan: m.lan } : null;
    case "reject":
      return typeof m.code === "string" ? { t: "reject", code: m.code } : null;
    case "closed":
      return m.reason === "host-left" || m.reason === "removed" ? { t: "closed", reason: m.reason } : null;
    case "pong":
      return { t: "pong" };
    default:
      return null;
  }
}
