// The characters' drawings (rendered by tools/render-people.js): five faces
// each, in two sizes (the table; lists). And "you": an eye, open or shut.
import type { PersonaId } from "../ai/personas";

export const FACES = ["calm", "think", "win", "bust", "wow"] as const;
/** win: a point or perskie oczko; bust: a fura; wow: someone else's perskie oczko. */
export type Face = (typeof FACES)[number];

export const PEOPLE: Record<PersonaId, Record<Face, number>> = {
  zosia: {
    calm: require("../../assets/people/zosia-calm.webp"),
    think: require("../../assets/people/zosia-think.webp"),
    win: require("../../assets/people/zosia-win.webp"),
    bust: require("../../assets/people/zosia-bust.webp"),
    wow: require("../../assets/people/zosia-wow.webp"),
  },
  kuba: {
    calm: require("../../assets/people/kuba-calm.webp"),
    think: require("../../assets/people/kuba-think.webp"),
    win: require("../../assets/people/kuba-win.webp"),
    bust: require("../../assets/people/kuba-bust.webp"),
    wow: require("../../assets/people/kuba-wow.webp"),
  },
  witek: {
    calm: require("../../assets/people/witek-calm.webp"),
    think: require("../../assets/people/witek-think.webp"),
    win: require("../../assets/people/witek-win.webp"),
    bust: require("../../assets/people/witek-bust.webp"),
    wow: require("../../assets/people/witek-wow.webp"),
  },
  hela: {
    calm: require("../../assets/people/hela-calm.webp"),
    think: require("../../assets/people/hela-think.webp"),
    win: require("../../assets/people/hela-win.webp"),
    bust: require("../../assets/people/hela-bust.webp"),
    wow: require("../../assets/people/hela-wow.webp"),
  },
  ola: {
    calm: require("../../assets/people/ola-calm.webp"),
    think: require("../../assets/people/ola-think.webp"),
    win: require("../../assets/people/ola-win.webp"),
    bust: require("../../assets/people/ola-bust.webp"),
    wow: require("../../assets/people/ola-wow.webp"),
  },
  marek: {
    calm: require("../../assets/people/marek-calm.webp"),
    think: require("../../assets/people/marek-think.webp"),
    win: require("../../assets/people/marek-win.webp"),
    bust: require("../../assets/people/marek-bust.webp"),
    wow: require("../../assets/people/marek-wow.webp"),
  },
  profesor: {
    calm: require("../../assets/people/profesor-calm.webp"),
    think: require("../../assets/people/profesor-think.webp"),
    win: require("../../assets/people/profesor-win.webp"),
    bust: require("../../assets/people/profesor-bust.webp"),
    wow: require("../../assets/people/profesor-wow.webp"),
  },
  hrabia: {
    calm: require("../../assets/people/hrabia-calm.webp"),
    think: require("../../assets/people/hrabia-think.webp"),
    win: require("../../assets/people/hrabia-win.webp"),
    bust: require("../../assets/people/hrabia-bust.webp"),
    wow: require("../../assets/people/hrabia-wow.webp"),
  },
};

export const PEOPLE_SMALL: Record<PersonaId, Record<Face, number>> = {
  zosia: {
    calm: require("../../assets/people/zosia-calm-sm.webp"),
    think: require("../../assets/people/zosia-think-sm.webp"),
    win: require("../../assets/people/zosia-win-sm.webp"),
    bust: require("../../assets/people/zosia-bust-sm.webp"),
    wow: require("../../assets/people/zosia-wow-sm.webp"),
  },
  kuba: {
    calm: require("../../assets/people/kuba-calm-sm.webp"),
    think: require("../../assets/people/kuba-think-sm.webp"),
    win: require("../../assets/people/kuba-win-sm.webp"),
    bust: require("../../assets/people/kuba-bust-sm.webp"),
    wow: require("../../assets/people/kuba-wow-sm.webp"),
  },
  witek: {
    calm: require("../../assets/people/witek-calm-sm.webp"),
    think: require("../../assets/people/witek-think-sm.webp"),
    win: require("../../assets/people/witek-win-sm.webp"),
    bust: require("../../assets/people/witek-bust-sm.webp"),
    wow: require("../../assets/people/witek-wow-sm.webp"),
  },
  hela: {
    calm: require("../../assets/people/hela-calm-sm.webp"),
    think: require("../../assets/people/hela-think-sm.webp"),
    win: require("../../assets/people/hela-win-sm.webp"),
    bust: require("../../assets/people/hela-bust-sm.webp"),
    wow: require("../../assets/people/hela-wow-sm.webp"),
  },
  ola: {
    calm: require("../../assets/people/ola-calm-sm.webp"),
    think: require("../../assets/people/ola-think-sm.webp"),
    win: require("../../assets/people/ola-win-sm.webp"),
    bust: require("../../assets/people/ola-bust-sm.webp"),
    wow: require("../../assets/people/ola-wow-sm.webp"),
  },
  marek: {
    calm: require("../../assets/people/marek-calm-sm.webp"),
    think: require("../../assets/people/marek-think-sm.webp"),
    win: require("../../assets/people/marek-win-sm.webp"),
    bust: require("../../assets/people/marek-bust-sm.webp"),
    wow: require("../../assets/people/marek-wow-sm.webp"),
  },
  profesor: {
    calm: require("../../assets/people/profesor-calm-sm.webp"),
    think: require("../../assets/people/profesor-think-sm.webp"),
    win: require("../../assets/people/profesor-win-sm.webp"),
    bust: require("../../assets/people/profesor-bust-sm.webp"),
    wow: require("../../assets/people/profesor-wow-sm.webp"),
  },
  hrabia: {
    calm: require("../../assets/people/hrabia-calm-sm.webp"),
    think: require("../../assets/people/hrabia-think-sm.webp"),
    win: require("../../assets/people/hrabia-win-sm.webp"),
    bust: require("../../assets/people/hrabia-bust-sm.webp"),
    wow: require("../../assets/people/hrabia-wow-sm.webp"),
  },
};

export const YOU = { open: require("../../assets/people/you-open.webp"), shut: require("../../assets/people/you-shut.webp") };
export const YOU_SMALL = { open: require("../../assets/people/you-open-sm.webp"), shut: require("../../assets/people/you-shut-sm.webp") };
