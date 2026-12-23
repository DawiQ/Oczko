// The last matches (oczko.history.v2), newest first. Decisions are kept packed
// ("0h0s1h…|…": seat and move, rounds separated), about 15 times smaller than as
// objects: the whole history is one entry, and Android does not read entries
// over 2 MB. v1 (decisions as objects) is read and moved over.
import type { Decision } from "../game/GameController";
import { validateRules } from "../engine/rules";
import { looksLikeRecord, type HistoryRecord } from "../history/record";
import { readForUpdate, readJSON, removeKey, updater, writeJSON, type KV } from "./kv";

export const HISTORY_KEY = "oczko.history.v2";
export const HISTORY_KEY_V1 = "oczko.history.v1";
/** Kept on the phone; without Oczko Pro the last `FREE_HISTORY` are shown. */
export const MAX_HISTORY = 50;
export const FREE_HISTORY = 10;

interface Stored {
  v: 1 | 2;
  records: unknown[];
}
const looksLikeStored = (v: 1 | 2) => (x: unknown): x is Stored => typeof x === "object" && x !== null && (x as Stored).v === v && Array.isArray((x as Stored).records);

export function packDecisions(ds: readonly Decision[]): string {
  let round = 1;
  let out = "";
  for (const d of ds) {
    for (; round < d.round; round++) out += "|";
    out += d.seat + (d.action === "hit" ? "h" : "s");
  }
  return out;
}

/** The decisions back (null: not a packed string). */
export function unpackDecisions(text: unknown): Decision[] | null {
  if (typeof text !== "string" || !/^(?:\d[hs]|\|)*$/.test(text)) return null;
  const out: Decision[] = [];
  text.split("|").forEach((part, i) => {
    for (let k = 0; k < part.length; k += 2) out.push({ round: i + 1, seat: Number(part[k]), action: part[k + 1] === "h" ? "hit" : "stand" });
  });
  return out;
}

const share = (x: number) => Math.round(x * 1000) / 1000;
const pack = (r: HistoryRecord) => ({
  ...r,
  decisions: packDecisions(r.decisions),
  ...(r.analysis ? { analysis: r.analysis.map((a) => ({ ...a, standWin: share(a.standWin), hitWin: share(a.hitWin) })) } : {}),
});
const unpack = (x: unknown): unknown => (typeof x === "object" && x !== null ? { ...x, decisions: unpackDecisions((x as { decisions: unknown }).decisions) } : x);

/** Broken records are dropped one by one, never the whole history. Rules as
 *  the engine reads them now (before version 1.1 the two-aces rule was a boolean). */
const clean = (records: unknown[]): HistoryRecord[] =>
  records.filter(looksLikeRecord).map((r) => ({ ...r, setup: { ...r.setup, rules: validateRules(r.setup.rules) ?? r.setup.rules } }));

/** The history; throws when the storage cannot be read. */
async function read(kv: KV): Promise<HistoryRecord[]> {
  const now = await readForUpdate(kv, HISTORY_KEY, looksLikeStored(2));
  const records = now ? clean(now.records.map(unpack)) : [];
  // The old entry may be too big for Android to read at all: go on without it.
  const old = await readJSON(kv, HISTORY_KEY_V1, looksLikeStored(1));
  if (!old) return records;
  const ids = new Set(records.map((r) => r.id));
  return [...records, ...clean(old.records).filter((r) => !ids.has(r.id))];
}

export const loadHistory = (kv: KV): Promise<HistoryRecord[]> => read(kv).catch(() => []);

const update = updater(read, async (kv, records) => {
  await writeJSON(kv, HISTORY_KEY, { v: 2, records: records.slice(0, MAX_HISTORY).map(pack) });
  // The old entry goes only once the new one is really there.
  if ((await readJSON(kv, HISTORY_KEY_V1, looksLikeStored(1))) && (await readJSON(kv, HISTORY_KEY, looksLikeStored(2)))) await removeKey(kv, HISTORY_KEY_V1);
});

export const addRecord = (kv: KV, rec: HistoryRecord) => update(kv, (r) => [rec, ...r.filter((x) => x.id !== rec.id)]);
export const updateRecord = (kv: KV, rec: HistoryRecord) => update(kv, (r) => r.map((x) => (x.id === rec.id ? rec : x)));
export const clearHistory = (kv: KV) => update(kv, () => []);

/** The history as JSON text (export): packed too — sharing a text on Android
 *  fits in about 1 MB. */
export const exportHistory = (records: readonly HistoryRecord[]) => JSON.stringify({ app: "oczko", v: 2, records: records.map(pack) });
