// Display typeface: Brygada 1918 Bold — a Polish face from 1918, revived, under
// the SIL Open Font License (src/info/licenses.ts). It has Latin and Cyrillic,
// so every language uses the one file. Only one weight is shipped; set
// fontWeight "normal" with it so Android does not synthesise a bolder face.
import { Brygada1918_700Bold } from "@expo-google-fonts/brygada-1918/700Bold";

export const DISPLAY = "Oczko_Display";

export const DISPLAY_FONT = { [DISPLAY]: Brygada1918_700Bold };
