// Who may sit at a table set up in the lobby. Pure.
import type { PersonaId } from "../ai/personas";
import { MAX_SEATS, type Rules } from "../engine/rules";

/** Seats without Oczko Pro (you included); 7–8 need Pro or today's big table. */
export const FREE_SEATS = 6;
/** The biggest table, you included. */
const MAX_TABLE = 8;

/** The most rivals with this deck. */
export const maxRivals = (rules: Rules): number => Math.min(MAX_SEATS[rules.deck], MAX_TABLE) - 1;

/** `persona` sits down on seat `i` (the seat after the last one: a new chair);
 *  null takes the chair away — never the last one. */
export function seated(bots: readonly PersonaId[], i: number, persona: PersonaId | null): PersonaId[] {
  const next = bots.slice();
  if (persona) next[Math.min(i, bots.length)] = persona;
  else if (bots.length > 1) next.splice(i, 1);
  return next;
}
