// Saf yardımcılar: yanıt oluşturma. Framework, ağ ve dosya sistemi yok (docs/MIMARI.md, kural 1).
// Yalnız Web standardı Response kullanılır; bağlama ve G/Ç worker/index.ts'dedir.

/** JSON gövdeli yanıt; başlıklar ek olarak verilebilir. Önbelleğe alınmaz. */
export function jsonYanit(
  durum: number,
  govde: unknown,
  ekBasliklar: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(govde), {
    status: durum,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...ekBasliklar,
    },
  });
}

/** Yönlendirme yanıtı; hedef göreli yol olmalı (açık yönlendirme yok), öntanımlı 303 (POST sonrası GET). */
export function yonlendir(hedef: string, durum: 301 | 302 | 303 | 307 | 308 = 303): Response {
  if (!hedef.startsWith("/") || hedef.startsWith("//")) {
    throw new Error(`yönlendirme hedefi göreli bir yol olmalı: ${hedef}`);
  }
  return new Response(null, {
    status: durum,
    headers: { location: hedef, "cache-control": "no-store" },
  });
}
