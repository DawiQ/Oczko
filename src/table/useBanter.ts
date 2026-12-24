// The rivals' banter for one table, tied to React.
import { useEffect, useState, useSyncExternalStore } from "react";

import { Banter, type BanterState, type Seen } from "./banter";

export function useBanter(seen: Seen, say: boolean): { banter: Banter; talk: BanterState; salt: number } {
  // Not from the game's seed: that stays inside the controller.
  const [salt] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const [banter] = useState(() => new Banter({ say, salt }));
  const talk = useSyncExternalStore(banter.subscribe, banter.get);
  useEffect(() => banter.feed(seen), [banter, seen]);
  useEffect(() => () => banter.dispose(), [banter]);
  return { banter, talk, salt };
}
