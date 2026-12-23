import { memoryKV, readJSON, removeKey, writeJSON, type KV, readForUpdate, updater } from "../kv";

interface Thing {
  v: 1;
  n: number;
}
const looksLikeThing = (x: unknown): x is Thing =>
  typeof x === "object" && x !== null && (x as Thing).v === 1 && typeof (x as Thing).n === "number";

const KEY = "oczko.thing.v1";

describe("kv", () => {
  it("reads null for a missing key", async () => {
    expect(await readJSON(memoryKV(), KEY, looksLikeThing)).toBeNull();
  });

  it("reads null for corrupt JSON (never throws)", async () => {
    expect(await readJSON(memoryKV({ [KEY]: "{not json" }), KEY, looksLikeThing)).toBeNull();
  });

  it("reads null when the validator rejects the value", async () => {
    expect(await readJSON(memoryKV({ [KEY]: JSON.stringify({ v: 2, n: 1 }) }), KEY, looksLikeThing)).toBeNull();
    expect(await readJSON(memoryKV({ [KEY]: "null" }), KEY, looksLikeThing)).toBeNull();
  });

  it("writes and reads back", async () => {
    const kv = memoryKV();
    await writeJSON(kv, KEY, { v: 1, n: 7 });
    expect(await readJSON(kv, KEY, looksLikeThing)).toEqual({ v: 1, n: 7 });
  });

  it("a read sees every write issued before it, in order", async () => {
    const kv = memoryKV();
    void writeJSON(kv, KEY, { v: 1, n: 1 });
    void writeJSON(kv, KEY, { v: 1, n: 2 });
    void writeJSON(kv, KEY, { v: 1, n: 3 });
    expect(await readJSON(kv, KEY, looksLikeThing)).toEqual({ v: 1, n: 3 });
  });

  it("removes a key", async () => {
    const kv = memoryKV({ [KEY]: JSON.stringify({ v: 1, n: 1 }) });
    await removeKey(kv, KEY);
    expect(await readJSON(kv, KEY, looksLikeThing)).toBeNull();
  });

  it("survives a failing store", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const broken: KV = {
      get: () => Promise.reject(new Error("io")),
      set: () => Promise.reject(new Error("io")),
      remove: () => Promise.reject(new Error("io")),
    };
    await expect(writeJSON(broken, KEY, { v: 1, n: 1 })).resolves.toBeUndefined();
    await expect(removeKey(broken, KEY)).resolves.toBeUndefined();
    expect(await readJSON(broken, KEY, looksLikeThing)).toBeNull();
    // A failed write does not block the next one.
    const kv = memoryKV();
    await writeJSON(kv, KEY, { v: 1, n: 5 });
    expect(await readJSON(kv, KEY, looksLikeThing)).toEqual({ v: 1, n: 5 });
    warn.mockRestore();
  });
});

describe("updater", () => {
  const update = updater<{ v: 1; n: number }>(async (kv) => (await readForUpdate(kv, KEY, looksLikeThing)) ?? { v: 1, n: 0 }, (kv, x) => writeJSON(kv, KEY, x));
  const add = (x: { v: 1; n: number }) => ({ ...x, n: x.n + 1 });

  it("loses no update of two quick ones; missing or corrupt data starts afresh", async () => {
    const kv = memoryKV({ [KEY]: "{not json" });
    void update(kv, add);
    expect(await update(kv, add)).toEqual({ v: 1, n: 2 });
  });

  it("never writes over a storage it could not read", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const kv = memoryKV({ [KEY]: JSON.stringify({ v: 1, n: 900 }) });
    let failures = 2;
    const flaky: KV = { ...kv, get: (k) => (failures-- > 0 ? Promise.reject(new Error("io")) : kv.get(k)) };
    expect(await update(flaky, add)).toBeNull();
    expect(await readJSON(kv, KEY, looksLikeThing)).toEqual({ v: 1, n: 900 });
    // One failure: read again, nothing lost.
    failures = 1;
    expect(await update(flaky, add)).toEqual({ v: 1, n: 901 });
    warn.mockRestore();
  });
});
