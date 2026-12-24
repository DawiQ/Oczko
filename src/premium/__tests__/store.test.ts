// The RevenueCat adapter over a stand-in of its SDK: what each answer of the
// store means for the app.
import { Platform } from "react-native";
import Purchases from "react-native-purchases";

import { noStore, revenueCatStore } from "../store";

let mockKey = "test_key";
jest.mock("../config", () => ({ monetizationConfig: () => ({ revenueCatKey: mockKey, entitlement: "pro", offering: "", rewardedUnit: "" }) }));

const sdk = Purchases as unknown as Record<string, unknown>;
const real = { ...sdk };
const os = Platform.OS;
const info = (pro: boolean, subs: string[] = []) => ({ entitlements: { active: pro ? { pro: { expirationDateMillis: null, willRenew: false } } : {} }, activeSubscriptions: subs });
const yearly = {
  identifier: "$rc_annual",
  packageType: "ANNUAL",
  product: { identifier: "oczko_pro_yearly", priceString: "29,99 zł", subscriptionPeriod: "P1Y", productCategory: "SUBSCRIPTION", introPrice: { price: 0, period: "P1W" }, defaultOption: null },
};
const forever = {
  identifier: "$rc_lifetime",
  packageType: "LIFETIME",
  product: { identifier: "oczko_pro_lifetime", priceString: "59,99 zł", subscriptionPeriod: null, productCategory: "NON_SUBSCRIPTION", introPrice: null, defaultOption: null },
};
const failing = (code: string, userCancelled = false) => async () => {
  throw Object.assign(new Error(code), { code, userCancelled });
};

beforeEach(() => {
  sdk.getOfferings = async () => ({ all: {}, current: { availablePackages: [yearly, forever] } });
});
afterEach(() => {
  Object.assign(sdk, real);
  Platform.OS = os;
  mockKey = "test_key";
});

describe("revenueCatStore", () => {
  it("is switched off without a key, or when the SDK does not start", () => {
    mockKey = "";
    expect(revenueCatStore()).toBe(noStore);
    mockKey = "test_key";
    sdk.configure = () => {
      throw new Error("no native module");
    };
    expect(revenueCatStore()).toBe(noStore);
  });

  describe("a purchase", () => {
    const buy = async (purchase: unknown, restore?: unknown) => {
      sdk.purchasePackage = purchase;
      if (restore) sdk.restorePurchases = restore;
      const store = revenueCatStore();
      await store.plans();
      return store.purchase("$rc_annual");
    };

    it("paid: Pro", async () => expect(await buy(async () => ({ customerInfo: info(true) }))).toBe("ok"));
    it("paid, but not confirmed yet: pending", async () => expect(await buy(async () => ({ customerInfo: info(false) }))).toBe("pending"));
    it("a cash or delayed payment (an error for RevenueCat): pending, not failed", async () => expect(await buy(failing("20"))).toBe("pending"));
    it("cancelled by the player", async () => expect(await buy(failing("1", true))).toBe("cancelled"));
    it("already bought: restored", async () => expect(await buy(failing("6"), async () => info(true))).toBe("ok"));
    it("already bought, nothing to restore or offline: failed", async () => {
      expect(await buy(failing("6"), async () => info(false))).toBe("error");
      expect(await buy(failing("6"), failing("10"))).toBe("error");
    });
    it("no connection: failed", async () => expect(await buy(failing("10"))).toBe("error"));
    it("an unknown plan: failed", async () => expect(await revenueCatStore().purchase("$rc_annual")).toBe("error"));
  });

  describe("the free trial", () => {
    const trial = async () => (await revenueCatStore().plans()).map((p) => p.trialDays);

    it("App Store: only for an account that may still use it", async () => {
      Platform.OS = "ios";
      const asked: string[][] = [];
      const say = (status: number) => async (ids: string[]) => {
        asked.push(ids);
        return { oczko_pro_yearly: { status } };
      };
      sdk.checkTrialOrIntroductoryPriceEligibility = say(2);
      expect(await trial()).toEqual([7, null]);
      expect(asked).toEqual([["oczko_pro_yearly"]]);
      sdk.checkTrialOrIntroductoryPriceEligibility = say(1);
      expect(await trial()).toEqual([null, null]);
      sdk.checkTrialOrIntroductoryPriceEligibility = say(0);
      expect(await trial()).toEqual([null, null]);
      sdk.checkTrialOrIntroductoryPriceEligibility = failing("10");
      expect(await trial()).toEqual([null, null]);
    });

    it("Google Play: as listed (it leaves out what the account may not use)", async () => {
      Platform.OS = "android";
      sdk.checkTrialOrIntroductoryPriceEligibility = failing("not on Android");
      expect(await trial()).toEqual([7, null]);
    });
  });

  it("manages a subscription only when there is one", async () => {
    let opened = 0;
    sdk.showManageSubscriptions = async () => void opened++;
    sdk.getCustomerInfo = async () => info(true);
    expect(await revenueCatStore().manage()).toBe("none");
    expect(opened).toBe(0);
    sdk.getCustomerInfo = async () => info(true, ["oczko_pro:roczny"]);
    expect(await revenueCatStore().manage()).toBe("opened");
    expect(opened).toBe(1);
    sdk.showManageSubscriptions = failing("0");
    expect(await revenueCatStore().manage()).toBe("failed");
  });
});
