// Polish: the computer characters (portraits, colours and levels live in
// src/ai/personas.ts; only words here).
import type { Line, PersonaId } from "../../ai/personas";

export interface PersonaText {
  name: string;
  /** "z …": the name in the instrumental case. */
  withName: string;
  /** Short label of the level / style. */
  label: string;
  blurb: string;
  /** Remarks at the table, in this character's voice: at most 36 characters,
   *  no grammatical gender (of anyone), nothing about the cards in hand. */
  says: Record<Line, string>;
}

export const personas: Record<PersonaId, PersonaText> = {
  zosia: {
    name: "Zosia", withName: "Zosią", label: "Początki", blurb: "Dobiera, póki karty są ładne",
    says: {
      hello: "Mogę rozdawać?",
      hit: "Jeszcze jedną!",
      stand: "Mi już starczy.",
      bust: "Ojej. Za dużo.",
      win: "Mam punkt! Mam punkt!",
      wow: "O rany!",
      yours: "Ładnie!",
    },
  },
  kuba: {
    name: "Kuba", withName: "Kubą", label: "Łatwy", blurb: "Staje już przy 14",
    says: {
      hello: "No to jedziemy.",
      hit: "Dobra, dawaj.",
      stand: "Stoję.",
      bust: "No nie…",
      win: "Proszę bardzo.",
      wow: "Serio?",
      yours: "Niech będzie.",
    },
  },
  witek: {
    name: "Witek", withName: "Witkiem", label: "Ryzykant", blurb: "Ciągnie do 20, często ma furę",
    says: {
      hello: "Dziś mam nosa.",
      hit: "Jeszcze jedna. Co może pójść źle?",
      stand: "Dobra. Tym razem starczy.",
      bust: "To mogło pójść źle.",
      win: "A nie mówię?",
      wow: "Takie coś to ja rozumiem.",
      yours: "Fart. Czysty fart.",
    },
  },
  hela: {
    name: "Hela", withName: "Helą", label: "Ostrożna", blurb: "Nie lubi ryzyka — staje przy 16",
    says: {
      hello: "Siadajcie, siadajcie.",
      hit: "No, jeszcze jedną. Małą.",
      stand: "Mnie tam wystarczy.",
      bust: "I po co mi to było.",
      win: "Powolutku, a do przodu.",
      wow: "Matko jedyna!",
      yours: "Brawo, brawo.",
    },
  },
  ola: {
    name: "Ola", withName: "Olą", label: "Średnia", blurb: "Gra rozsądnie, staje przy 17",
    says: {
      hello: "Tylko jedna partia. Naprawdę.",
      hit: "Biorę.",
      stand: "Starczy.",
      bust: "Statystycznie musiało się zdarzyć.",
      win: "Rozsądek popłaca.",
      wow: "Dwa asy? No nie wierzę.",
      yours: "Dobra robota.",
    },
  },
  marek: {
    name: "Marek", withName: "Markiem", label: "Trudny", blurb: "Patrzy, kto jeszcze jest w grze",
    says: {
      hello: "Gramy.",
      hit: "Karta.",
      stand: "Starczy.",
      bust: "Trudno.",
      win: "Mhm.",
      wow: "Hm!",
      yours: "Nieźle.",
    },
  },
  profesor: {
    name: "Profesor", withName: "Profesorem", label: "Ekspert", blurb: "Szacuje szanse przed każdym ruchem",
    says: {
      hello: "Kreda jest? Zeszyt jest?",
      hit: "Zaryzykujmy hipotezę.",
      stand: "Na tym poprzestanę.",
      bust: "Hipoteza obalona.",
      win: "Co było do okazania.",
      wow: "Fascynujące!",
      yours: "Celująco.",
    },
  },
  hrabia: {
    name: "Hrabia", withName: "Hrabią", label: "Mistrz", blurb: "Rozważa tysiące rozdań na ruch",
    says: {
      hello: "Państwo pozwolą, że usiądę.",
      hit: "Poproszę.",
      stand: "Dziękuję, wystarczy.",
      bust: "Skandal.",
      win: "Drobiazg.",
      wow: "Czapki z głów!",
      yours: "Gratulacje. Szczere.",
    },
  },
};
