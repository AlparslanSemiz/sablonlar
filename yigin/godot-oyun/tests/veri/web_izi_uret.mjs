// Web çekirdeğini koşar, altın kaydı yazar: her tohum için hamleler ve her adımın durum özeti.
//   node tests/veri/web_izi_uret.mjs <çekirdek.mjs>          web_izi.json'u yazar
//   node tests/veri/web_izi_uret.mjs <çekirdek.mjs> --bak    dosya webin bugünkü kuralıyla aynı değilse kırmızı
//
// Çekirdeğin dışa verdiği:
//   yeni(tohum) -> { hamleler(), oyna(hamle), bitti(), ozet() }
//   TURLER ve hamleTuru(hamle)   isteğe bağlı: kayıtta hiç geçmeyen hamle türü kırmızıdır
//   SENARYOLAR = [{ tohum, hamleler }]   isteğe bağlı: rastgele oyunda çıkmayan durum (ör. beraberlik) elle oynanır
//   EN_COK_ADIM   isteğe bağlı: rastgele turda en çok adım (öntanım 300); hamle listesi uzunsa kayıt küçülsün
// Hamle ve özet JSON'a girebilen, kısa değerlerdir: kimlik, zaman ve metin koyma.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HEDEF = new URL('./web_izi.json', import.meta.url);
const TOHUMLAR = [...Array(40).keys(), 123456789, 2147483647, 2147483648, 4294967295];

function dur(neden) {
  console.error(`WEB IZI KIRMIZI: ${neden}`);
  process.exit(1);
}

// Çekirdek durumunu yerinde değiştirebilir: o anki hâli kopyalanır. JSON, NaN'ı sessizce null yapar.
const kopya = (deger) =>
  JSON.parse(JSON.stringify(deger, (ad, v) => (typeof v === 'number' && !Number.isFinite(v) ? dur(`${ad} sayı değil: ${v}`) : v)));

function oynat(cekirdek, tohum, gecen, senaryo) {
  const tur = cekirdek.yeni(tohum);
  const bas = kopya(tur.ozet());
  const adimlar = [];
  let sec = tohum; // hamleyi seçen üreteç oyununkinden ayrıdır
  while (!tur.bitti() && adimlar.length < (senaryo?.length ?? EN_COK_ADIM)) {
    const hamleler = kopya(tur.hamleler());
    if (!hamleler.length) dur(`tohum ${tohum}: tur bitmedi ama hamle yok`);
    sec = (Math.imul(sec, 1103515245) + 12345) >>> 0;
    const hamle = senaryo ? senaryo[adimlar.length] : hamleler[(sec >>> 16) % hamleler.length];
    gecen.add(cekirdek.hamleTuru?.(hamle));
    tur.oyna(hamle);
    adimlar.push({ hamleler, hamle, ozet: kopya(tur.ozet()) });
  }
  return { tohum, bas, adimlar, bitti: tur.bitti() };
}

const [yol, secenek] = process.argv.slice(2);
if (!yol) dur('kullanım: node web_izi_uret.mjs <çekirdek.mjs> [--bak]');
const cekirdek = await import(pathToFileURL(resolve(yol)));
const EN_COK_ADIM = cekirdek.EN_COK_ADIM ?? 300;
const gecen = new Set();
const turlar = TOHUMLAR.map((tohum) => oynat(cekirdek, tohum, gecen));
for (const s of cekirdek.SENARYOLAR ?? []) turlar.push(oynat(cekirdek, s.tohum, gecen, s.hamleler));
const eksik = (cekirdek.TURLER ?? []).filter((tur) => !gecen.has(tur));
if (eksik.length) dur(`hiç oynanmayan hamle türü: ${eksik.join(', ')}`);
if (!turlar.some((t) => t.bitti)) dur(`${EN_COK_ADIM} adımda hiçbir tur bitmedi: bitiş kuralı sınanmaz`);

const metin = `{"bicim":1,"turlar":[\n${turlar.map((t) => JSON.stringify(t)).join(',\n')}\n]}\n`;
if (secenek === '--bak') {
  if (readFileSync(HEDEF, 'utf8').replaceAll('\r\n', '\n') !== metin) dur('web_izi.json webin kuralından ayrı; önce nedenini bul, sonra yeniden yaz');
} else writeFileSync(HEDEF, metin);
const adim = turlar.reduce((n, t) => n + t.adimlar.length, 0);
console.log(`web izi: ${turlar.length} tur, ${adim} adım, ${turlar.filter((t) => t.bitti).length} tur bitti, ${metin.length >> 10} KB`);
