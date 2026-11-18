const ALFABE = "abcdefghijkmnpqrstuvwxyz23456789"; // karışan karakterler (0/o, 1/l) yok

// Rastgele kaynağı dışarıdan alır; çekirdek saf kalır, testte sabit değer verilir.
export function codeFromBytes(bytes: Uint8Array): string {
  let sonuc = "";
  for (const b of bytes) sonuc += ALFABE.charAt(b % ALFABE.length);
  return sonuc;
}
