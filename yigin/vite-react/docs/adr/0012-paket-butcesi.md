# 0012: Paket boyutu bütçesi (size-limit) ve macOS ad-hoc imza

Tarih: 2026-11-19
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Çıktının boyutu sessizce büyür: bir bağımlılık eklenir, kimse fark etmez, çevrimdışı tek dosya ve ilk yükleme ağırlaşır. Boyut ancak sayıyla ve CI'ı kıran bir eşikle denetlenir. Eşik elle yazılırsa "gevşetmek" tek satırlık bir değişikliktir; bu yüzden değer tek kaynaktan gelmeli ve gevşetme ayrıca yakalanmalı.

Masaüstü kabuğunda (ADR 0010) macOS ikilisi imzasızdır. Apple Silicon imzasız ikiliyi hiç çalıştırmaz; Apple Developer hesabı (ücretli) bu şablonun kapsamında değildir.

## Karar

1. **size-limit** (`size-limit` ve `@size-limit/file`, tam sürüme sabit) `dist/` ve `dist-tek/index.html` için gzip boyutunu ölçer. `.size-limit.json` iki girdi taşır; ikisinin limiti şablonun `paket_kb` eşiğidir (`ortak/esikler.toml`, copier `esik_paket_kb`). `npm run boyut`, `npm run kontrol` içinde `build` ve `build:tek`'ten sonra koşar.
2. **Gevşetme kapısı:** `scripts/check_gates.py` (`kapi_ek.py`) `.size-limit.json` içindeki her limiti ürüne üretilmiş `paket_kb` eşiğiyle karşılaştırır; büyükse `KAPI UYUMU KIRMIZI`. Ayrıca dosya `dist` ile `dist-tek`'i kapsamalı ve `kontrol` `npm run boyut` çağırmalıdır. Limiti elle yükseltmek ancak esikleri değiştiren bir şablon güncellemesiyle olur.
3. **Eşik değeri:** 120 kB gzip. Ölçüm (2026-11-19): `dist` ~104,5 kB (JS + CSS + HTML + `public/`), `dist-tek` ~103,3 kB; eşik ölçümün ~%15 üstündedir. Bütçe küçük bir uygulamaya yeter; büyük bir kütüphane eklemek bilinçli bir karar gerektirir.
4. **macOS ad-hoc imza:** `src-tauri/tauri.conf.json` içinde `bundle.macOS.signingIdentity` `"-"`'dir (ad-hoc imza). `npm run tauri-dogrula` bunu denetler. Ad-hoc imza ikiliyi çalışabilir kılar ama noter onayı (notarization) değildir: Gatekeeper uyarısı sürer, kullanıcı elle izin verir (README "İmzasız sürüm uyarısı").

## Değerlendirilen seçenekler

- **Varsayılan: boyut ölçmemek:** sıfır bakım, ama büyüme fark edilmez.
- **Vite `build.chunkSizeWarningLimit`:** yalnız uyarır, CI'ı kırmaz ve tek dosya derlemesini görmez.
- **bundlewatch / bundlesize:** harici hizmet ya da bakımsız araç; size-limit yerelde ve ağsız çalışır.
- **Yalnız `@size-limit/preset-app` (gerçek tarayıcıda zamanlama):** Chrome gerektirir ve yavaştır; gzip boyutu yeterli bir yaklaşıktır, `@size-limit/file` bağımlılıksızdır.
- **Developer ID imzası ve noter onayı:** Gatekeeper uyarısını kaldırır, ama yıllık ücretli hesap ve sertifika yönetimi ister; ayrı bir iştir. Hesap açılınca `signingIdentity` değişir ve `tauri-dogrula` kuralı aynı değişiklikte güncellenir.
- **İmzasız bırakmak (`signingIdentity` yok):** Apple Silicon'da ikili hiç açılmaz; ad-hoc imza bunun en ucuz çözümüdür.

## Sonuçlar

- \+ Boyut artışı PR'da kırmızıdır; eşik tek kaynaktandır ve gevşetilemez.
- \+ Ad-hoc imza ücretsizdir ve yerel/CI derlemesinde ek sır istemez.
- − gzip boyutu gerçek yük süresinin yaklaşığıdır; ağ ve çözümleme maliyetini ölçmez.
- − Gatekeeper uyarısı kalır; kullanıcı sağ tık > Aç ile izin vermelidir.

## Çıkış planı

`size-limit`, `@size-limit/file`, `.size-limit.json`, `boyut` betiği ve `kapi_ek.py` boyut denetimi silinir; `paket_kb` eşiği kaldırılır. Developer ID'ye geçişte `signingIdentity` kimlik adı olur ve `tauri-dogrula.mjs` içindeki `imzaBulgulari` güncellenir.
