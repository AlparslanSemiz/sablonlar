// Eş zamanlılık testi işçisi: node ekle_isci.ts <defter> <no> <adet>
import { ekle } from "../src/defter.ts";

const [yol, no, adet] = process.argv.slice(2) as [string, string, string];
for (let i = 0; i < Number(adet); i++) ekle(yol, "t", "o", "k", "g", "kim", `p${no}-${i}`);
