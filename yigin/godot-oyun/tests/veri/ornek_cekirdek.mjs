// Örnek web çekirdeği: yığınlardan taş al, biten yığın yedekten rastgele dolar. Kendi oyununda sil;
// yerine web kuralını içe alıp aynı yüzü veren bir .mjs yaz (sözleşme web_izi_uret.mjs'te).

const zarAc = (tohum) => {
  let a = tohum;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

export const TURLER = ['1 taş', '2 taş', '3 taş'];
export const hamleTuru = ([, adet]) => `${adet} taş`;

export function yeni(tohum) {
  const zar = zarAc(tohum);
  const yigin = () => 1 + Math.floor(zar() * 5);
  const yiginlar = Array.from({ length: 4 }, yigin);
  let puan = 0;
  let yedek = 6;
  const hamleler = () => yiginlar.flatMap((n, yer) => [1, 2, 3].filter((adet) => adet <= n).map((adet) => [yer, adet]));
  return {
    hamleler,
    oyna([yer, adet]) {
      yiginlar[yer] -= adet;
      puan += adet * adet;
      if (yiginlar[yer] === 0 && yedek > 0) {
        yedek -= 1;
        yiginlar[yer] = yigin();
      }
    },
    bitti: () => hamleler().length === 0,
    ozet: () => ({ yiginlar, puan, yedek }),
  };
}
