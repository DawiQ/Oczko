// One rewarded ad offered by a screen: loading, failed, and dropped when the
// player leaves the offer (closes the sheet, goes back, opens Oczko Pro)
// before the ad is on the screen.
import { useCallback, useEffect, useRef, useState } from "react";

import { usePremium } from "./PremiumProvider";
import type { Reward } from "./wallet";

export function useRewardedAd() {
  const { watchAd } = usePremium();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    running.current?.abort();
    running.current = null;
    setBusy(false);
    setFailed(false);
  }, []);
  useEffect(() => () => running.current?.abort(), []);

  /** Resolves whether the reward was granted. */
  const watch = async (reward: Reward): Promise<boolean> => {
    if (running.current) return false;
    const mine = (running.current = new AbortController());
    setBusy(true);
    setFailed(false);
    const ok = await watchAd(reward, mine.signal);
    if (running.current !== mine) return ok; // cancelled meanwhile
    running.current = null;
    setBusy(false);
    setFailed(!ok);
    return ok;
  };
  return { busy, failed, watch, cancel };
}
