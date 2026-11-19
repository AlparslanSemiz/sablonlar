// Çeviri girişi: dil -> çeviri tablosu. `Record<Dil, Ceviri>` yeni bir dil eklenince çevirisiz
// derlemeyi kırar; anahtar eşitliği ayrıca index.test.ts ile denetlenir.
import type { Dil } from "../lib/site";
import { de } from "./de";
import { en } from "./en";
import { type Ceviri, tr } from "./tr";

export const ceviriler: Record<Dil, Ceviri> = { tr, en, de };

export function ceviri(dil: Dil): Ceviri {
  return ceviriler[dil];
}
