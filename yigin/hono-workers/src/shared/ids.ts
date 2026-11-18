const ALFABE = "abcdefghijkmnpqrstuvwxyz23456789"; // karışan karakterler (0/o, 1/l) yok

// Rastgele kaynağı dışarıdan alır; çekirdek saf kalır, testte sabit değer verilir.
export function codeFromBytes(bytes: Uint8Array): string {
  let sonuc = "";
  for (const b of bytes) sonuc += ALFABE.charAt(b % ALFABE.length);
  return sonuc;
}

const UUIDV7_ZAMAN_MAKS = 2 ** 48 - 1;
const UUIDV7_RASTGELE_BAYT = 10;

// UUIDv7 (RFC 9562): 48 bit Unix ms zaman + sürüm 7 + varyant 10 + 74 bit rastgele.
// Zamana göre sıralanır (D1 dizinleri ve imleçli sayfalama için iyi). Bağımlılık yok; saat ve
// rastgele kaynağı dışarıdan gelir, çekirdek saf kalır. Aynı ms içinde sıra garantisi vermez.
export function uuidV7(now: () => Date, randomBytes: (n: number) => Uint8Array): string {
  const ms = now().getTime();
  if (!Number.isInteger(ms) || ms < 0 || ms > UUIDV7_ZAMAN_MAKS) {
    throw new RangeError("UUIDv7 zamanı 0..2^48-1 ms aralığında olmalı");
  }
  const rastgele = randomBytes(UUIDV7_RASTGELE_BAYT);
  if (rastgele.length < UUIDV7_RASTGELE_BAYT) {
    throw new RangeError(`UUIDv7 için ${UUIDV7_RASTGELE_BAYT} rastgele bayt gerekir`);
  }
  const bayt = new Uint8Array(16);
  for (let i = 0; i < 6; i++) bayt[i] = Math.floor(ms / 2 ** (8 * (5 - i))) % 256;
  bayt.set(rastgele.subarray(0, UUIDV7_RASTGELE_BAYT), 6);
  bayt[6] = ((bayt[6] ?? 0) & 0x0f) | 0x70;
  bayt[8] = ((bayt[8] ?? 0) & 0x3f) | 0x80;
  const hex = Array.from(bayt, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
