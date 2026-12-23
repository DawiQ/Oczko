// Key-value persistence. AsyncStorage on the device; tests inject a Map.
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export const deviceKV: KV = {
  get: (k) => AsyncStorage.getItem(k),
  set: (k, v) => AsyncStorage.setItem(k, v),
  remove: (k) => AsyncStorage.removeItem(k),
};

export function memoryKV(init: Record<string, string> = {}): KV {
  const m = new Map(Object.entries(init));
  return {
    get: async (k) => m.get(k) ?? null,
    set: async (k, v) => void m.set(k, v),
    remove: async (k) => void m.delete(k),
  };
}

// Writes are queued and reads wait for the queue, so a read always sees every
// write issued before it (e.g. the table saving on unmount, then the start
// screen reloading).
let pending: Promise<void> = Promise.resolve();
function enqueue(op: () => Promise<void>): Promise<void> {
  pending = pending.then(op, op);
  return pending;
}

/** Read JSON for an update: missing, corrupt or refused by `valid` → null, but
 *  a storage that could not be read throws (nobody knows what is there, so
 *  nothing may be written over it). */
export async function readForUpdate<T>(kv: KV, key: string, valid: (x: unknown) => x is T): Promise<T | null> {
  await pending;
  // A busy storage often answers the second time.
  const raw = await kv.get(key).catch(() => kv.get(key));
  if (raw == null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Read JSON; anything missing, corrupt, unreadable or failing `valid` yields null. */
export async function readJSON<T>(kv: KV, key: string, valid: (x: unknown) => x is T): Promise<T | null> {
  try {
    return await readForUpdate(kv, key, valid);
  } catch {
    return null;
  }
}

/** Read-modify-write, one after another: two quick updates never lose one
 *  another, and an unreadable storage is never overwritten (null: not saved). */
export function updater<T>(load: (kv: KV) => Promise<T>, save: (kv: KV, x: T) => Promise<void>): (kv: KV, f: (x: T) => T) => Promise<T | null> {
  let chain: Promise<unknown> = Promise.resolve();
  return (kv, f) => {
    const next = chain.then(async () => {
      let now: T;
      try {
        now = await load(kv);
      } catch (e) {
        console.warn("storage: could not read, nothing changed", e);
        return null;
      }
      const x = f(now);
      await save(kv, x);
      return x;
    });
    chain = next.catch(() => {});
    return next;
  };
}

export function writeJSON(kv: KV, key: string, value: unknown): Promise<void> {
  const text = JSON.stringify(value);
  return enqueue(async () => {
    try {
      await kv.set(key, text);
    } catch (e) {
      console.warn(`storage: could not save ${key}`, e);
    }
  });
}

export function removeKey(kv: KV, key: string): Promise<void> {
  return enqueue(async () => {
    try {
      await kv.remove(key);
    } catch (e) {
      console.warn(`storage: could not remove ${key}`, e);
    }
  });
}
