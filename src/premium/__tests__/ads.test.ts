// The AdMob adapter over a stand-in of its SDK: consent, the reward, and an ad
// dropped when the player left the offer.
import * as sdk from "react-native-google-mobile-ads";

import { adMobAds, LOAD_TIMEOUT_MS, noAds } from "../ads";

jest.mock("../config", () => ({ monetizationConfig: () => ({ revenueCatKey: "", entitlement: "pro", offering: "", rewardedUnit: "unit" }) }));

type Status = "NOT_REQUIRED" | "REQUIRED" | "OBTAINED";
const consent = sdk.AdsConsent as unknown as Record<string, unknown>;
const ad = sdk.RewardedAd as unknown as Record<string, unknown>;
const mobile = sdk.default() as unknown as Record<string, unknown>;
const real = { consent: { ...consent }, ad: { ...ad }, mobile: { ...mobile } };

/** One player's consent as Google's form keeps it. */
let user: { status: Status; can: boolean; personalised: boolean; updates: number; forms: number; changes: number };
/** What was asked of the SDK itself, in order. */
let calls: string[];
/** The ads asked for. */
let made: { npa: boolean; emit(e: string): void; shown: number; loading: number }[];

beforeEach(() => {
  user = { status: "OBTAINED", can: true, personalised: true, updates: 0, forms: 0, changes: 0 };
  made = [];
  calls = [];
  mobile.setRequestConfiguration = async (c: { maxAdContentRating?: string }) => void calls.push(`rating ${c.maxAdContentRating}`);
  mobile.initialize = async () => void calls.push("initialize");
  const info = () => ({ status: user.status, canRequestAds: user.can, privacyOptionsRequirementStatus: user.status === "NOT_REQUIRED" ? "NOT_REQUIRED" : "REQUIRED" });
  consent.requestInfoUpdate = async () => (user.updates++, info());
  consent.loadAndShowConsentFormIfRequired = async () => (user.forms++, info());
  consent.showPrivacyOptionsForm = async () => (user.changes++, info());
  consent.getUserChoices = async () => ({ selectPersonalisedAds: user.status !== "NOT_REQUIRED" && user.personalised });
  ad.createForAdRequest = (_unit: string, o: { requestNonPersonalizedAdsOnly: boolean }) => {
    const on = new Map<string, () => void>();
    const one = { npa: o.requestNonPersonalizedAdsOnly, emit: (e: string) => on.get(e)?.(), shown: 0, loading: 0 };
    made.push(one);
    return {
      addAdEventListener: (e: string, fn: () => void) => {
        on.set(e, fn);
        return () => on.delete(e);
      },
      load: () => void one.loading++,
      show: async () => void one.shown++,
    };
  };
});
afterEach(() => {
  Object.assign(consent, real.consent);
  Object.assign(ad, real.ad);
  Object.assign(mobile, real.mobile);
  jest.useRealTimers();
});

const tick = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
/** Watches an ad to the end. */
const watched = async (ads: ReturnType<typeof adMobAds>) => {
  const n = made.length;
  const r = ads.showRewarded();
  await tick();
  for (const e of ["rewarded_loaded", "rewarded_earned_reward", "closed"]) made[n]?.emit(e);
  return r;
};

describe("the reward", () => {
  it("comes for an ad watched to the end", async () => {
    expect(await watched(adMobAds())).toBe(true);
    expect(made[0].shown).toBe(1);
  });

  it("does not for one closed early, or that did not load", async () => {
    const ads = adMobAds();
    const early = ads.showRewarded();
    await tick();
    made[0].emit("rewarded_loaded");
    made[0].emit("closed");
    expect(await early).toBe(false);
    const broken = ads.showRewarded();
    await tick();
    made[1].emit("error");
    expect(await broken).toBe(false);
    expect(made[1].shown).toBe(0);
  });

  it("gives up on a slow ad and never shows it later", async () => {
    jest.useFakeTimers();
    const r = adMobAds().showRewarded();
    await tick();
    jest.advanceTimersByTime(LOAD_TIMEOUT_MS);
    expect(await r).toBe(false);
    made[0].emit("rewarded_loaded");
    expect(made[0].shown).toBe(0);
  });
});

describe("a family game", () => {
  it("limits the ads to PG before the first one", async () => {
    expect(await watched(adMobAds())).toBe(true);
    expect(calls).toEqual(["rating PG", "initialize"]);
  });

  it("shows none when the limit cannot be set", async () => {
    mobile.setRequestConfiguration = async () => {
      throw new Error("not set");
    };
    expect(await watched(adMobAds())).toBe(false);
    expect(made).toHaveLength(0);
  });
});

describe("leaving the offer", () => {
  it("while the ad loads: it is never shown", async () => {
    const left = new AbortController();
    const r = adMobAds().showRewarded(left.signal);
    await tick();
    expect(made[0].loading).toBe(1);
    left.abort();
    expect(await r).toBe(false);
    made[0].emit("rewarded_loaded");
    expect(made[0].shown).toBe(0);
  });

  it("before the consent is known: no form and no ad", async () => {
    const left = new AbortController();
    const r = adMobAds().showRewarded(left.signal);
    left.abort();
    expect(await r).toBe(false);
    expect(user.forms).toBe(0);
    expect(made).toHaveLength(0);
  });

  it("once the ad is on the screen: the reward still counts", async () => {
    const left = new AbortController();
    const r = adMobAds().showRewarded(left.signal);
    await tick();
    made[0].emit("rewarded_loaded");
    left.abort();
    made[0].emit("rewarded_earned_reward");
    made[0].emit("closed");
    expect(await r).toBe(true);
  });
});

describe("consent", () => {
  it("is asked about once while it holds", async () => {
    const ads = adMobAds();
    await watched(ads);
    await watched(ads);
    expect(user.updates).toBe(1);
    expect(made.map((m) => m.npa)).toEqual([false, false]);
  });

  it("missing: no ad now, and asked about again next time", async () => {
    user = { ...user, status: "REQUIRED", can: false };
    const ads = adMobAds();
    expect(await watched(ads)).toBe(false);
    expect(made).toHaveLength(0);
    user = { ...user, status: "OBTAINED", can: true };
    expect(await watched(ads)).toBe(true);
  });

  it("offline: no ad now, and asked about again next time", async () => {
    const ads = adMobAds();
    const update = consent.requestInfoUpdate;
    consent.requestInfoUpdate = async () => {
      throw new Error("offline");
    };
    expect(await watched(ads)).toBe(false);
    expect(await ads.privacyOptions()).toBe("failed");
    consent.requestInfoUpdate = update;
    expect(await watched(ads)).toBe(true);
  });

  it("changed in the privacy options: the next ad follows it", async () => {
    const ads = adMobAds();
    await watched(ads);
    user.personalised = false;
    expect(await ads.privacyOptions()).toBe("shown");
    expect(user.changes).toBe(1);
    await watched(ads);
    expect(made.map((m) => m.npa)).toEqual([false, true]);
  });

  it("never asked yet: the privacy options open the first form, not both", async () => {
    user.status = "REQUIRED";
    expect(await adMobAds().privacyOptions()).toBe("shown");
    expect([user.forms, user.changes]).toEqual([1, 0]);
  });

  it("not required (outside the EEA): not taken for a refusal, and nothing to set", async () => {
    user.status = "NOT_REQUIRED";
    const ads = adMobAds();
    await watched(ads);
    expect(made[0].npa).toBe(false);
    expect(await ads.privacyOptions()).toBe("notRequired");
    expect(user.changes).toBe(0);
  });

  it("refused personalisation or unreadable choices: non-personalised", async () => {
    user.personalised = false;
    await watched(adMobAds());
    consent.getUserChoices = async () => {
      throw new Error("no string");
    };
    await watched(adMobAds());
    expect(made.map((m) => m.npa)).toEqual([true, true]);
  });
});

it("noAds offers nothing", async () => {
  expect(noAds.available).toBe(false);
  expect(await noAds.showRewarded()).toBe(false);
  expect(await noAds.privacyOptions()).toBe("notRequired");
});
