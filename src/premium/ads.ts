// Rewarded ads (AdMob, react-native-google-mobile-ads): only when the player
// asks for one, never during a round. The EU consent form (Google UMP) comes
// first; without consent to personalised ads the ads are non-personalised.
// A family game: no ad rated above PG (this setting wins over AdMob's panel).
import mobileAds, {
  AdEventType,
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
  AdsConsentStatus,
  MaxAdContentRating,
  RewardedAd,
  RewardedAdEventType,
  TestIds,
} from "react-native-google-mobile-ads";

import { monetizationConfig } from "./config";

/** The privacy options form: "notRequired" outside the EEA / UK / Switzerland. */
export type PrivacyResult = "shown" | "notRequired" | "failed";

export interface AdsApi {
  readonly available: boolean;
  /** Show one rewarded ad; resolves true once the reward is earned. Aborting
   *  `signal` (the player left the offer) before the ad is on the screen
   *  drops it: nothing may pop up later, e.g. during a round. */
  showRewarded(signal?: AbortSignal): Promise<boolean>;
  /** The consent form again, to change what was chosen. */
  privacyOptions(): Promise<PrivacyResult>;
}

export const noAds: AdsApi = {
  available: false,
  showRewarded: async () => false,
  privacyOptions: async () => "notRequired",
};

export const LOAD_TIMEOUT_MS = 15_000;

export function adMobAds(): AdsApi {
  const configured = monetizationConfig().rewardedUnit;
  const unit = __DEV__ ? TestIds.REWARDED : configured;
  if (!unit) return noAds;
  // The consent settled in this session. Only a consent that lets ads run is
  // remembered: a refused, unfinished or changed one is asked about again.
  let consent: { nonPersonalised: boolean } | null = null;
  const settle = async (signal?: AbortSignal) => {
    if (consent) return consent;
    try {
      await AdsConsent.requestInfoUpdate();
      if (signal?.aborted) return null;
      const info = await AdsConsent.loadAndShowConsentFormIfRequired();
      if (!info.canRequestAds) return null;
      // Before anything is requested; when it cannot be set, there are no ads.
      await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG });
      await mobileAds().initialize();
      // Where no consent is required there are no choices to read either
      // (which is not a refusal).
      const nonPersonalised =
        info.status !== AdsConsentStatus.NOT_REQUIRED && !(await AdsConsent.getUserChoices().catch(() => null))?.selectPersonalisedAds;
      return (consent = { nonPersonalised });
    } catch {
      return null;
    }
  };
  return {
    available: true,
    showRewarded: async (signal) => {
      const c = await settle(signal);
      if (!c || signal?.aborted) return false;
      const ad = RewardedAd.createForAdRequest(unit, { requestNonPersonalizedAdsOnly: c.nonPersonalised });
      return new Promise<boolean>((resolve) => {
        let earned = false;
        let done = false;
        const subs: (() => void)[] = [];
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          signal?.removeEventListener("abort", drop);
          subs.forEach((u) => u());
          resolve(ok);
        };
        const drop = () => finish(false);
        const timer = setTimeout(drop, LOAD_TIMEOUT_MS);
        signal?.addEventListener("abort", drop);
        subs.push(
          ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
            if (done) return;
            // On the screen from now on: neither the timeout nor leaving the
            // offer may take the reward away.
            clearTimeout(timer);
            signal?.removeEventListener("abort", drop);
            ad.show().catch(drop);
          }),
          ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
            earned = true;
          }),
          ad.addAdEventListener(AdEventType.CLOSED, () => finish(earned)),
          ad.addAdEventListener(AdEventType.ERROR, drop)
        );
        ad.load();
      });
    },
    privacyOptions: async () => {
      try {
        const info = await AdsConsent.requestInfoUpdate();
        // Never asked yet: the first form, else the one to change the choice.
        if (info.status === AdsConsentStatus.REQUIRED) await AdsConsent.loadAndShowConsentFormIfRequired();
        else if (info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED) await AdsConsent.showPrivacyOptionsForm();
        else return "notRequired";
        return "shown";
      } catch {
        return "failed";
      } finally {
        consent = null; // read the new choice before the next ad
      }
    },
  };
}
