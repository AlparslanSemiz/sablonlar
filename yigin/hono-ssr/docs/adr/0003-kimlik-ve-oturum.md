# 0003: Kimlik ve oturum: kendi oturum katmanımız, PBKDF2 (WebCrypto)

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 1Y

## Bağlam

Giriş e-posta + parolayla yapılır; oturum çerezle taşınır. Ücretsiz katmanda istek başına CPU 10 ms'dir.
Parola özeti tek pahalı işlemdir: PBKDF2-SHA256 100000 tekrar yerelde yaklaşık 16 ms, Better Auth'un
varsayılan scrypt'i (N=16384, r=16) yaklaşık 82 ms ölçüldü. Workers PBKDF2'de en çok 100000 tekrar kabul
eder (workerd #1346; yerel workerd bu sınırı uygulamaz).

## Karar

- **Parola:** PBKDF2-SHA256, 16 bayt rastgele tuz, `PAROLA_TEKRAR` (öntanım ve üst sınır 100000; `src/env.ts`
  açılışta reddeder). Özet biçimi `pbkdf2-sha256$<tekrar>$<tuz>$<özet>`; tekrar sayısı özetle saklanır, düşük
  tekrarlı özet başarılı girişte yeniden üretilir. Karşılaştırma sabit zamanlıdır.
- **Oturum:** 32 bayt rastgele belirteç (base64url) yalnız çerezde; D1'de `SHA-256(belirteç)` tutulur
  (sızan veritabanı oturum çaldırmaz). Kayan süre `OTURUM_GUN` (30): ömrün yarısı geçince uzatılır,
  süresi dolan silinir. Çıkış kaydı siler.
- **Çerez:** `HttpOnly`, `SameSite=Lax`, `Path=/`; https'te `__Host-oturum` ve `Secure`.
- **CSRF:** `hono/csrf` (form gönderiminde `Origin` aynı köken olmalı) + `SameSite=Lax`.
- **Kaba kuvvet:** `GIRIS_SINIRI` (Workers Rate Limiting, IP başına dakikada 10) giriş ve kayıt gönderiminde.
- **Hesap sayımı:** bilinmeyen e-postada da özet hesaplanır, mesaj geneldir.
- **Yetki:** `src/shared/authorize.ts` (varsayılan red); politika özelliğin `core.ts`'inde.

## Değerlendirilen seçenekler

- **Better Auth (native D1):** olgun, eklentili; ama 17 bağımlılık ve scrypt öntanımı ücretsiz CPU'yu ~8 kat
  aşar, hasher yine de değiştirilmeli. E-posta doğrulama, OAuth gibi gereksinimler doğarsa yeniden değerlendirilir.
- **Lucia kılavuzu deseni, kendi kodumuz:** seçildi. ~200 satır, bağımlılıksız (WebCrypto), tamamı testli.
- **Harici kimlik sağlayıcı (Cloudflare Access, OAuth):** ürüne göre; şablon e-posta/parolayla bağımsız kalır.

## Sonuçlar

- \+ Bağımlılık yok; her kural birim ve kenar testinde.
- − 100000 tekrar OWASP önerisinin (600000) altındadır ve giriş/kayıt isteği ücretsiz CPU sınırını aşabilir
  (ara sıra tolere edilir, garanti değil). E-posta doğrulama ve parola sıfırlama yok (`RISKS.md`).

## Çıkış planı

Özet biçimi sürümlüdür: yeni algoritma (ör. ücretli planda daha yüksek tekrar ya da Argon2 WASM) yeni önekle
eklenir, eski özetler girişte yükseltilir.
