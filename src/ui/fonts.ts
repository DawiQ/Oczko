// Display typeface: one file for every language — Fraunces ExtraBold with the
// Cyrillic letters of Literata ExtraBold (Fraunces has none), built by
// tools/build-font.py, so a change of language needs no other font. Both are
// under the SIL Open Font License (src/info/licenses.ts). Only one weight is
// shipped; set fontWeight "normal" with it so Android does not synthesise a
// bolder face.
export const DISPLAY = "Oczko_Display";

export const DISPLAY_FONT = { [DISPLAY]: require("../../assets/fonts/OczkoDisplay.ttf") as number };
