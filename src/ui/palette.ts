// Colours of the app (docs/mockups/oczko-stol.html): ink and pens on squared
// paper, a tablecloth, wood and an old wallpaper. Independent of the system's
// light or dark theme.
export const P = {
  // Paper: screens, sheets, notes.
  bg: "#FBFAF2",
  surface: "#FFFDF6",
  surface2: "#F3E9D5",
  line: "#D9CBB0",
  text: "#1E1A18",
  textSoft: "#463D36",
  muted: "#6B5F55",
  // Pens.
  /** The red pen: what is chosen, links. */
  accent: "#BC3326",
  onAccent: "#FCF6E9",
  /** Behind a chosen or a highlighted thing. */
  accentBg: "#F8E4DC",
  /** The blue pen: numbers, scores. */
  pen: "#2B4C9B",
  ok: "#2F6B4C",
  danger: "#BC3326",
  dangerBg: "#F8E4DC",
  // Drawings.
  ink: "#1E1A18",
  paper: "#FCF6E9",
  cream: "#F7EEDC",
  ochre: "#E0A136",
  // The room and the table: always light text.
  wall: "#6E2F2A",
  wood: "#8C5A34",
  cloth: "#24503F",
  clothText: "#FCF6E9",
  clothSoft: "#E9DFCB",
  clothGold: "#F6CF82",
  /** A dark veil over the table. */
  veil: "rgba(27,15,13,0.6)",
} as const;
