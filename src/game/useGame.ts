// The only glue between the game and React: creates the controller, saves
// after every move, records the statistics, stops the bots on unmount.
import { useEffect, useState, useSyncExternalStore } from "react";

import { buildRecord } from "../history/record";
import { addRecord } from "../storage/history";
import { clearSavedGame, isResumable, saveGame } from "../storage/save";
import { newBadges, type BadgeId } from "../profile/progress";
import { recordMatch, recordRound, updateStats, type Stats } from "../storage/stats";
import type { KV } from "../storage/kv";
import { GameController, type ControllerDeps, type SavedGame } from "./GameController";
import type { Pace } from "./pace";
import type { GameSetup } from "./setup";
import type { GameSnapshot } from "./TableGame";

export type GameSource = { setup: GameSetup } | { saved: SavedGame };

export interface UseGameOptions {
  kv: KV;
  pace?: Pace;
  sleep?: ControllerDeps["sleep"];
  decide?: ControllerDeps["decide"];
  /** Called with every finished round (e.g. the history). */
  onRoundEnd?: ControllerDeps["onRoundEnd"];
  /** Badges just earned, in the match with this seed. */
  onBadges?: (badges: BadgeId[], seed: number) => void;
}

export function createGame(source: GameSource, opts: UseGameOptions): GameController {
  const { kv } = opts;
  const count = (seed: number, f: (s: Stats) => Stats) =>
    void updateStats(kv, (before) => {
      const after = f(before);
      const got = newBadges(before, after);
      if (got.length) opts.onBadges?.(got, seed);
      return after;
    });
  const deps: ControllerDeps = {
    pace: opts.pace,
    sleep: opts.sleep,
    decide: opts.decide,
    // A finished match stays saved until its last round is shown and recorded.
    onSave: (s) => void (isResumable(s) ? saveGame(kv, s) : clearSavedGame(kv)),
    onRoundEnd: (info) => {
      count(info.setup.seed, (st) => recordRound(st, info.match, info.me));
      opts.onRoundEnd?.(info);
    },
    onMatchEnd: (info) => {
      const personas = info.setup.seats.flatMap((s) => (s.kind === "bot" ? [s.persona] : []));
      count(info.setup.seed, (st) => recordMatch(st, info.match, info.me, personas));
      void addRecord(kv, buildRecord(info, Date.now()));
    },
    onEngineError: (e) => console.warn("oczko: engine error", e),
  };
  return "saved" in source ? new GameController(source.saved.setup, deps, source.saved) : new GameController(source.setup, deps);
}

export function useGame(source: GameSource, opts: UseGameOptions): { game: GameController; snapshot: GameSnapshot } {
  const [game] = useState(() => createGame(source, opts));
  useEffect(() => () => game.dispose(), [game]);
  const snapshot = useSyncExternalStore(game.subscribe, game.getSnapshot);
  return { game, snapshot };
}
