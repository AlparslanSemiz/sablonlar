# Değişiklik günlüğü

Sürümler yeniden eskiye sıralıdır. Ürünler `copier update --vcs-ref <etiket>` ile sürüm alır; ürün CI'sinin
çağırdığı iş akışı etiketi `ci_surum` cevabıdır (README "Şablon düzeltmelerini almak").

## Yayınlanmadı

- **godot-oyun:** Açılışta Godot'nun simgesi ve gri zemini yerine oyunun kendi görüntüsü: Android, Windows, Linux ve web'de `splash_color` zemininde `icon.svg`nin `on` katmanı. `LaunchCover` (`src/kabuk`) motorun açılışını aynı resimle sürdürür, oyun ilk karelerini arkada çizince solar; ağır hazırlık `KabukOyunu.prepare_launch()`e yazılır. Windows `.exe`si oyunun simgesini taşır. **Geçiş:** `oyun.toml` `[oyun]`a `splash_color` yazılır (yoksa koyu mavi), `gorev ayar` ve `gorev ikon` koşulur, `varlik/splash.png` `varliklar.toml`a girer. Deneme APK'sı artık Gradle ile derlenir (`android_source.zip` gerekir, 20-40 sn).
- **godot-oyun:** mağaza başlığının biçimi ve öne çıkan görselin zemini paletten verilebilir (`store_title`, `store_background`); betiği değiştirmek gerekmez.
- **Düzeltme:** mağaza çekimi sırasında başka pencereye geçilince oyun duraklıyordu, çalan ses kapanırken sızıntı yazıp çekimi ara sıra kırmızı yapıyordu.

## v0.12.1 (2026-12-30)

- **Düzeltme:** `test_metinler.gd` oyunun "Yeni tur" metnini sınıyordu; düğmesinin adını değiştiren oyunda kırmızıydı. Artık tablonun ilk satırına bakar.

## v0.12.0 (2026-12-30)

- **godot-oyun:** Ayarlar'ın başlığındaki bilgi simgesiyle açılan "Teşekkürler" ekranı: motorun ve pakete giren eklentilerin lisans metni, başında oyunun kendi atfı (`KabukOyunu.tesekkurler()`). Metin parmakla kayar. **Geçiş:** başkasından kural, çizim ya da yazı tipi alan oyun `tesekkurler()`i yazar, metni `metinler.gd`ye iki dilde koyar.
- **Düzeltme:** v0.11.1'de `test_web_izi.gd`nin bir satırı 100 karakteri aşıyordu, `web_eslik` açık üründe `bicim` kırmızıydı.

## v0.11.1 (2026-12-30)

- **godot-oyun:** `.gitleaks.toml`: şablon özet listesindeki `"dosya/yolu" = "sha256"` satırı artık sır sayılmaz. İstisna yalnız o dosyada, o biçimde ve `generic-api-key` kuralındadır; aynı dosyadaki sahte anahtar yakalanır (`ortak/betikler/test_gitleaks.py`).
- **godot-oyun, `web_eslik`:** testin iç sınıfı `SayanCekirdek`: oyunun kendi `Sayac` sınıfıyla çakışmaz.

## v0.11.0 (2026-12-30)

İkinci iki kişilik oyunla ortak çıkan parçalar.

- **godot-oyun, `rakip`:** `Mac`: kip, hamle listesi olarak kayıt, geri alma. Oyun genişletir. `Arama` 16384'e kadar hamle sayısını tanır (eskisi 1024).
- **godot-oyun:** `HareketSirasi` (`src/his`): tahta canlandırmaları sıraya girer, oyuncu beklemeden oynarsa sonuna gider, az harekette yerine ışınlanır.
- **godot-oyun, `web_eslik`:** web çekirdeği `EN_COK_ADIM` verirse rastgele turlar kısalır; hamle listesi uzun oyunda kayıt küçülür.

- **godot-oyun:** Windows'ta Godot ara sıra hiç çalışmadan kapanıyor (`0xC06D007F`, Git Bash'te 127; ölçülen sıklık 688 açılışta 1). Görevler bunu `UYARI` ile yazar ve yalnız bu durumda bir kez yeniden açar.

Aynı adlı kendi sınıfı (`Mac`) olan oyun onu güncellemeden önce yeniden adlandırır ya da siler.

## v0.10.0 (2026-12-29)

İlk taşınan oyunun eksikleri: iki kişilik oyunlar, bilgisayar rakibi ve güvenli bozma testi.

- **godot-oyun:** `boz` projenin geçici kopyasında koşar; yarıda kesilse de çalışma ağacında bozuk dosya kalmaz. `--is n` aynı anda açılan Godot sayısını seçer (öntanım en çok 4). Kod `olcme.py`den `bozma.py`ye ayrıldı.
- **godot-oyun:** yeni soru `rakip` (öntanım hayır): `Arama` (derinleşen alfa-beta, tahta bütçesi, iptal) ve `RakipIsci` (ayrı iş parçacığı; iş parçacığı olmayan webde kareler arasında dilimli hesap, aynı hamle).
- **godot-oyun:** yeni soru `kip_secimi` (öntanım hayır): `KipSecici`, yan yana kip ve zorluk düğmeleri.
- **godot-oyun, `web_eslik`:** web çekirdeği `SENARYOLAR` verirse altın kayda elle seçilmiş turlar da girer (rastgele oyunda çıkmayan beraberlik gibi).
- **godot-oyun:** `test_yazi.gd` oyunun yazı tipinde en, tr, de, pt-BR, es, fr ve pl harflerini arar. Kendi yazı tipi dar olan ürün güncellemeden sonra kırmızı olur; `latin-ext` dosyasını `fallbacks`a ekler.
- **godot-oyun:** `robot` iki kişilik oyunu tanır (`kazanan()`): kazanma paylarını yazar, isteğe bağlı `EN_COK_FARK`ı denetler. `puan`ı olmayan kuralda hamle sayısını ölçer. `goruntu` tanelerin durulmasını bekler.

## v0.9.0 (2026-12-29)

`godot-oyun` yeniden bakımda: her yeni oyun bu yığından başlar.

- **godot-oyun:** şablondan sapma kapısı. Şablonun sahibi olduğu dosyaların özeti `.sablon-ozet.toml` ile gelir; biri elle değişir, silinir ya da `src/kabuk` ile `src/his`e yeni betik girerse `kapi` dosyanın adını söyler. Bilerek ayrılan dosya `oyun.toml` `[sapma]`ya gerekçesiyle yazılır, gereksiz satır da kırmızıdır. Listeyi `betikler/ozet.py` yazar, bayatsa kök test kırmızıdır.
- **godot-oyun:** yeni soru `web_eslik` (öntanım hayır): web oyunlarının tohumlu üreteci (`EsZar`), web kuralının altın kaydını yazan `tests/veri/web_izi_uret.mjs` ve kaydı Godot'da yeniden oynayıp ilk farkı söyleyen eşlik testi.
- **godot-oyun:** `copier update` oyunun aynı adla baştan yazdığı dosyalara (`src/ana`, `yerlesim.gd`, `strateji.gd`, bunların testleri, `icon.svg`) artık dokunmaz; başka kodu birleştirmeye çalışıp çakışma çıkarmaz.
- **godot-oyun, Lonca:** üretimin sonda bastığı kayıtlar bütün araç modüllerini kapsar (mağaza ve hazırlık modülleri eksikti).
- **godot-oyun:** oyunun çevresi hazır gelir (`src/kabuk`): ana menü, duraklatma, onaylı baştan başlatma, ayarlar (ses, müzik, titreşim, az hareket, dil), Android geri hareketi, arkaya geçince duraklama, bozulmaya dayanıklı tek kayıt dosyası ve sürüm göçü, Türkçe ve İngilizce. Oyun `KabukOyunu` yüzüyle bağlanır; `hamle_bitti` sinyaliyle tur her hamlede yazılır, çökme hamle yutmaz. Ana sahne artık `src/ana/acilis.tscn`.
- **godot-oyun:** `test`, `duman`, `robot` ve `goruntu` `user://`i `build/oyuncu` altında görür; oyuncunun kaydına dokunulmaz. `boz` kabuğun mantığını ve kaydını da bozar, `--parca k/n` ile bölünür. `kapi` kabuk ile oyunun birbirini tanımadığını denetler. `goruntu` kabuğun ekranlarını da çeker.
- **godot-oyun:** deneme paketi telefonda sınama için logcat'e `KABUK ` satırları yazar; `paket` bu makinenin yayın paketini açar, satır ya da hata görürse kırmızıdır.
- **godot-oyun:** ortak his parçaları (`src/his`): titreşim, düğme, sahne geçişi, el ipucu, ezgi. Tane, halka, sarsıntı ve zıplama Juicee'den, ses ve müzik godot_sound_manager'dan (`KabukSesi`), geçiş gölgesi Universal-Transition-Shader'dan; sabit commit, lisansı ve kaydıyla `addons/`ta, autoload'suz. `kapi` eklenti kaydını ve yasak çağrıları denetler. Örnek sesler CC0 (`varlik/ses`). Oyuncunun ayarına kendiliğinden uyar. Kabuk ve oyun tek palet kullanır (`src/ana/palet.tres`). Android ön ayarında titreşim izni açıktır.
- **godot-oyun:** yeni `hiz` görevi gerçek dokunuşla kare süresini ölçer; `goruntu` bir hamlenin anlarını da çeker; deneme paketi telefonda `OLCUM ` satırı yazar.
- **godot-oyun:** tek ayar dosyası `oyun.toml` (ad, kimlik, sürüm, sürüm kodu, yön, diller, seçmeli parçalar); `ayar` Godot dosyalarına yazar, `surum` artırır, `kapi` ayrılanı yakalar. Kapalı parçanın kodu, eklentisi ve izni pakete girmez; yeni `icerik` kapısı bunu Android paketinden okur.
- **godot-oyun:** `paket aab [--deneme]` Google Play paketi çıkarır; yayın anahtarı yalnız ortam değişkeninden. İkonlar tek `icon.svg`den üretilir. iOS ön ayarı eklendi (denenmedi). `sablon-kur` Gradle şablonunu da açar.
- **godot-oyun:** `Gelir` ve `Platform` arayüzü, boş uygulamayla: oyun reklamı, satın almayı, paylaşmayı ve değerlendirmeyi eklentiyi bilmeden ister.
- **godot-oyun:** yeni `magaza` görevi mağaza kitini oyunun gerçek karelerinden üretir (iki dilde ekran görüntüleri, öne çıkan görsel, simge, tanıtım ve sosyal video, fastlane düzeninde metin, gizlilik metni, veri güvenliği cevapları); `yayin-hazir` eksikleri tek listede söyler. Metin sınırı `kapi`dedir. Hiçbir şey yüklenmez, gizlilik metnini sahip onaylar.
- **godot-oyun:** çeviri denetimi: boş, eksik, yer tutucusu farklı metin ve %40 uzun sahte çeviride 360 ve 320 genişlikte taşan yazı kırmızı.
- **godot-oyun:** `hiz` ve `OLCUM ` satırı en uzun karenin ne sırasında olduğunu yazar.
- **godot-oyun:** çevrimdışı hata kaydı (son 20 hata, kişisel veri silinerek) ve Ayarlar'da "Sorun bildir": metni kopyalar ya da paylaşma penceresini açar, kendiliğinden göndermez. Gizlilik metni bunu yazar. Az hareket, oyuncu seçene dek sistemin ayarını izler.
- **godot-oyun:** seçmeli `gunluk` parçası: günün turu ve sakin takvim; öntanımı kapalı. `KabukOyunu`ya `gunluk_baslat`, `tur_bitti` ve `yeni_tur_iste` eklendi.
- **godot-oyun:** ilk turun öğretmesi veri olarak yazılır; robot onu yalnız ekrandaki eli izleyerek geçer.
- **Kırıcı (godot-oyun):** `Ayarlar.DILLER` yerine `Ayarlar.diller`; `SesHavuzu`, `SesUretici`, `Sacinti`, `SacintiBicimi`, `Sarsinti` ve `Tane` yerine `KabukSesi` ve Juicee; `oyun.toml` `[eklentiler]`de `"hep"`; `icon.svg` 108 birimlik iki katmandır; `kontrol` Android paketi çıkarır. Adımlar kök README "godot-oyun: v0.9.0'a geçiş".
- **Kırıcı (godot-oyun):** `ana.gd` `KabukOyunu`yu genişletir ve `_ready`de tur başlatmaz. Kendi oyununu yazmış ürün `copier update` sonrası README "Kabuk" bölümündeki işlevleri yazar, düzeninde duraklat köşesini boş bırakır.
- **godot-oyun:** Godot 4.8; ikili (Linux, Windows) ve dışa aktarma şablonları resmî SHA512 ile sabit. `sablon-kur [dosya.tpz]` inmiş arşivi kullanır, yalnız gereken dokuz dosyayı açar.
- **godot-oyun:** mobil öncelik. Android, Windows, Linux ve web ön ayarı; `paket [kanal...]`. `export` görevi kalktı: yerine `paket linux windows`. iOS Mac istediği için açık iş (ürün README'si).
- **godot-oyun:** katmanlar `src/mantik`, `src/gorunum`, `src/ana`; dikey ve yatay düzeni `yerlesim.gd` seçer. Örnek özellik artık oynanan küçük bir taş patlatma oyunu (`ozellik` öntanımı `tahta`).
- **godot-oyun:** `robot` (belirlenimci, altın izli, `kontrol` içinde), `boz` (gdmutant ile bozma testi, ayrı görev), `goruntu` (iki yönde PNG), `telefon` (yerel ağda HTTPS önizleme). `kapi` artık katman (dosya ve üst katman erişimi dahil), tohum, tip uyarısı düzeyi, kural sınıfının testi, varlık kaydı ve hedefleri de denetler.
- **godot-oyun:** yeni sorular `yer` (`ayri-repo` | `lonca`) ve `uygulama_kimligi`; `godot_render` öntanımı `gl_compatibility`.
- **godot-oyun:** düzen çentik ve sistem çubuklarının dışında kalır; yatay telefonda taslak döner, dokunma hedefi 48 dp'nin, yazı 12 sp'nin altına inmez.
- **godot-oyun:** her Godot koşusu sürelidir ve ayrı adb kapısı kullanır; Godot kapanırken geliştiricinin telefon bağlantısını kesmez.
- **godot-oyun, ayrı repo, Windows:** `kontrol` Windows'ta da koşar: `iz/defter.py` `msvcrt` kilidi, lefthook yoksa uyarı. `is-akisi` Linux dışında açık `ATLANDI` yazar (bütün yığınlar).
- **godot-oyun, Lonca:** üretim sonda `omurga/kaynaklar.toml` kayıtlarını hazır basar.
- **Kırıcı (godot-oyun, eski ürün):** `copier update` örnek özelliği `src/<ozellik>/`den `src/mantik/`e taşır, `ana.gd`yi ve testlerini yeniden yazar; kendi oyununu yazmış ürün buradaki çakışmayı elle çözer, görsellerini `varliklar.toml`a yazar.

## v0.8.0 (2026-12-25)

Çekirdek üründen ajan kaydı çıktı. **Kırıcı (çekirdek):** `ajan/` ve `gorev.py ajan` kalktı. Ürünlerde `copier update --vcs-ref v0.8.0` ile alınır; `ci_surum` öntanımı `v0.6.0` kalır.

- **Kırıcı (çekirdek):** ajan kaydı çıkarıldı (`ajan/`, `gorev.py ajan`, örnek kanca ayarı ve testleri): kullanılmadı, `kontrol`ü yavaşlatıyordu. Yalnız onun testleri için duran `.gitleaks.toml` istisnası da kalktı; `.gitignore`daki `.cache/` satırı kalır (eski kayıtlar commit'e girmesin). Mevcut üründe `.cache/ajan/` kayıtları silinmez; elle kurulmuş kanca elle kaldırılır (README "Şablon düzeltmelerini almak").

## v0.7.0 (2026-12-24)

Çekirdek ürüne push öncesi yerel kapı, tip kapısı, tedarik zinciri bekleme süresi ve ajan için `.env` yasağı geldi; karar defteri `docs/adr/` ile değişti. **Kırıcı (çekirdek):** `iz.ekle`/`iz.dogrula` ve `gorev.py iz` kalktı, uv 0.9.17+ zorunlu, push kapısı için `lefthook` kurulu olmalı. Ürünlerde `copier update --vcs-ref v0.7.0` ile alınır, ardından `python3 betikler/gorev.py kur` çalıştırılır; `ci_surum` öntanımı `v0.6.0` kalır (çekirdek ürün iş akışı çağırmaz, ürünlerin çağırdığı iş akışları v0.6.3'ten beri değişmedi).

- **Düzeltme:** taze çekirdek üründe `kontrol` ilk koşuda yeşil, ikincide kırmızıydı: gitleaks, testlerdeki parçalı sahte anahtarları derlenmiş `.pyc` dosyasında birleşmiş buluyordu. `.gitleaks.toml` yalnız `__pycache__/*.pyc` dosyalarını atlar; varsayılan kurallar aynen geçerlidir. `test_cekirdek` artık `kontrol`ü iki kez koşar.
- **Düzeltme (dondurulmuş yığın):** astro-site `lychee.toml` `include_fragments = true` değeri lychee 0.24.2'de geçersizdi, bağlantı denetimi hiç başlamıyordu; `"anchor-only"` oldu (eski `true` davranışı). Ayar okununca form uçları (`/api/...`, Worker'da) kırık dosya sayılıyordu; hariç tutuldu.
- `cekirdek`: push öncesi yerel kapı. `lefthook.yml` `git push`tan önce `kontrol` koşar, kırmızıysa push durur; sınanan ile gönderilen ayrıysa (commit'lenmemiş değişiklik, başka dal) `betikler/pre-push/push_kapisi.py` durdurur. `gitleaks` kapısı depoda klasörü değil commit geçmişini tarar: git dışı `.env` push'u durdurmaz, sonradan silinmiş sır yakalanır. `gorev.py kur` kancayı kurar (`lefthook` sistemde kurulu olmalı; yoksa ya da klasör git deposu değilse uyarır, kurulum kırılmaz).
- `cekirdek`: `tip` kapısı (basedpyright, `standard`; `src`, `betikler`, `ajan`, `testler`), `kontrol` içinde `karmasiklik`tan sonra. Bulduğu altı tip hatası düzeltildi (katalog satır tipi, testlerdeki sahte koşucu imzası). `ortak/adlar.toml` güncellendi. Mevcut üründe `copier update` sonrası kapı ürünün kendi tip hatalarını da gösterebilir.
- `cekirdek`: tedarik zinciri. `[tool.uv] exclude-newer = "7 days"` (yeni yayımlanan sürüm kilide girmez; uv 0.9.17+ gerekir, `required-version`), `gorev.py denetim` (`uv audit`; önizleme komutu, koşamazsa açık ileti), `.github/dependabot.yml` (uv, haftalık, `cooldown` 7 gün).
- `cekirdek`: `kur`, `.claude/settings.json`a ajan için `.env` okuma yasağı ekler (`.env.example` okunur); dosyadaki öteki ayarlar ve kancalar kalır. Mevcut üründe `copier update`ten sonra `kur` çalıştırılır.
- **Kırıcı:** `cekirdek`: karar defteri (`iz/defter.py`, `iz/defter.jsonl`, `iz` kapısı ve görevi, `iz.ekle`/`iz.dogrula`) çıkarıldı; yerine `docs/adr/` (karar başına bir dosya, araç ve kapı yok). Adım günlüğü (`.iz/`) ve ajan kaydı aynen kalır. Mevcut üründe `iz/defter.jsonl` silinmez, artık doğrulanmaz. Dondurulmuş yığınlar değişmedi.
- `duman.yml` artık yalnız elle başlatılır: haftalık zamanlama kaldırıldı (dondurulmuş yığınlar için sürekli kırmızı bildirim üretiyordu).

## v0.6.3 (2026-12-22)

Çekirdek ürünün `kur` adımı hazır araç aramayı (`builtalready`) kurar; ajan kayıt maskelemesi ve JSONL okuma sertleştirildi; ilk günden kırmızı veren üç hata (ürün adına bağlı biçim, `gorev.py ajan`, masaüstü sürüm iş akışı) düzeltildi. Ürünlerde `copier update --vcs-ref v0.6.3` ile alınır; `ci_surum` öntanımı `v0.6.0` kalır (çekirdek ürün iş akışı çağırmaz).

- `cekirdek` sertleştirme (otomatik güvenlik incelemesi, 2026-12-22): ajan kayıt maskelemesi önekli/sonekli sır adlarını (`DB_PASSWORD=`, `client_secret:`), `token: Bearer ...` atamasını, adres içi parolayı (`sema://kullanici:parola@`) ve PEM özel anahtar bloğunu da maskeler; `şifre=`, `Authorization:` ve PGP anahtar bloğu da maskelenir; kökte gerçek bir `dosya:satir` olan kanıt maskelenmez; `Authorization` başlığı (sonekli adlarla, her şemada) ve kapanmayan tırnaklı değer satır sonuna dek maskelenir; maskeleme uzun metni önce keser (e-posta deseni 50 bin karakterde saniyeler sürüyordu); JSONL okuyucuları (`ajan/kayit.py`, `ajan/kanca.py`, `iz/kontrol.py`, `iz/koken.py`, `betikler/katalog.py`) yalnız `\n` ile böler (U+2028/U+0085 içeren kayıt bölünüp kaybolmaz); `kisisel_veri` UTF-8 olmayan metni atlamaz, latin-1 ile tarar; `ajan/settings.ornek.json` kancası önce proje köküne geçer.
- `cekirdek` `kur` sağlamlaştırma (dört bağımsız denetçi, 2026-12-22): `builtalready` adımı isteğe bağlı bir son adım oldu (`hazir_arac()`): beceriyi her zaman ürün köküne yazar (alt klasörden çalıştırılınca `src/.claude/` oluşuyordu; bütün hedefler artık kökte koşar), `init` hata verirse `kur` kırılmaz (uyarı), komut yoksa CI dışında tek satır bilgi verir, `.claude/` commit edilmemişse hatırlatır (`copier update` temiz ağaç ister). Ürün README ve AGENTS aracı tanıtır ve `.claude/`'ın commit edildiğini söyler. Test sahte bir `builtalready` ile her yerde (CI dahil) koşar.
- **Düzeltme:** `gorev.py ajan ...` her zaman `arac yok: ajan` (127) veriyordu (araç denetimi ürün kökünü aramıyordu); alt klasörden çalıştırılan hedefler de artık kökteki `.venv` araçlarını bulur. Ürün `.gitignore`: `.claude/settings.local.json`.
- **Düzeltme:** üretilen çekirdek, ürün adı kısa ya da uzunken ilk günden `lint` kırmızısı veriyordu (`belge.py`, `cli.py`, `test_yuruyen_iskelet.py` satır boyu ada bağlıydı); `test_cekirdek` kısa ve uzun adla da sınar.
- `arac.py --dizin <arac>`: aracı indirip ikilinin dizinini yazar; kök CI gitleaks'i PATH'e bununla koyar (kabuk `find`/`dirname` yerine).
- Kök README: "Sürüm çıkarma" adımı (etiketi ajan atar), sürüm örnekleri güncel etikete çekildi.
- **Düzeltme (dondurulmuş yığınlar, #21):** vite-react `masaustu-surum.yml` geçersiz YAML'dı (tırnaksız `run:` içinde `: `; iş akışı hiç başlamıyor, kök kombinasyon testi biome ayrıştırma hatası veriyordu); ts-kutuphane `yayin.yml`deki sabit sürümlü `npm install -g` zizmor `adhoc-packages` bulgusu için gerekçeli istisna aldı. Haftalık `duman` bu üç kombinasyonda 2026-11-30'dan beri kırmızıydı.
- Kök CI: `ortak` işi gitleaks'i `arac.py` ile PATH'e koyar; çekirdek uçtan uca testi (`test_cekirdek`, üründe `kontrol`) CI'da `arac yok: gitleaks` ile düşüyordu.
- `cekirdek`: `gorev.py kur`, `builtalready` komutu PATH'teyse `uv sync --locked`den sonra `builtalready init .` çalıştırır (beceri ve oturum kancaları ürünün `.claude/` klasörüne yazılır; ajan kod yazmadan önce hazır aracı arar). Komut yoksa adım atlanır; CI ve başka makinede kurulum değişmez.

## v0.6.2 (2026-11-29)

İş akışı düzeltmesi (`denetim.yml`, `mutasyon.yml`), kök CI'da Actions dakikası tasarrufu ve `cekirdek` seviyesi. Ürünlerde `ci_surum=v0.6.2` ile alınır; `ci_surum` öntanımı `v0.6.0` kalır.

- **Düzeltme:** `denetim.yml` ve `mutasyon.yml` geçersiz YAML'dı (tırnaksız `run:` içinde `: `); iş akışları hiç başlamıyor, bunları çağıran ürün `ci.yml`'i de tümüyle geçersiz sayılıyordu. `run:` tırnaklandı.
- Actions dakikası: kök CI'da kombinasyon matrisi ve e2e yalnız PR'da ve yalnız değişen yığınlar için (`gorev.py kombinasyonlar --degisen-taban REF`, `matris_daralt`); `main`'e push'ta yalnız ortak testler ve sır taraması. `duman.yml` günlükten haftalığa (pazartesi) indi.
- `seviye: cekirdek` (yalnız python-cli): budanmış tek kaynak `yigin/cekirdek/` (uv, `betikler/gorev.py`, kapılar, iz, CLI iskeleti, walking skeleton). Görev ve kapı adları atölyeden: `ortak/adlar.toml` + `test_adlar.py`; uçtan uca `test_cekirdek.py`. Diğer yığınlar ve eski python-cli ağacı donduruldu (README "Çekirdek").
- `cekirdek`: adım kataloğu `kayit/adimlar.toml` (`gorev.py katalog`, `adim <ad>`), cog ile üretilen README tablosu ve komut listesi (`belge`, `belge-kontrol`), komut ve yol varlık testi, `docs/rehber/yeni-adim.md`; `kontrol`a `katalog` ve `belge-kontrol` eklendi, `ortak/adlar.toml` güncellendi.
- Çekirdekte ajan kayıt (`ajan/`, G2.3): yalnız eklenen JSONL, maskeleme, SubagentStop kanca betiği (ayar örneği şablonda, kurulumu kullanıcı yapar), `gorev.py ajan ara|isaretle|bayat` (FTS5, kanıt satırı sha'sı ile bayatlık). Dışarı gönderim yok.

## v0.6.1 (2026-11-19)

`ortak/iz` sertleştirme (şeytanın avukatı paneli 2026-11-19, C10-C12); Python ve TS aynı davranış, her madde iki dilde testli.

- Adım günlüğü `json.dumps(default=str)` / TS `guvenliJson`: serileştirilemeyen nitelik (Path, set, bigint, döngü, Date) günlüğü ve asıl istisnayı çökertmez.
- Günlük yazımı hata verirse ve adımda asıl istisna varsa asıl istisna yükselir, günlük hatası stderr'e yazılır; asıl hata yoksa günlük hatası yükselir.
- Koşu kimliği (`kosu` ve `IZ_KOSU`) `^[A-Za-z0-9_-]{1,64}$` ile doğrulanır (`../`, `/`, boş, boşluk reddedilir); `adim`, `kapilari_kos`, `eksik_adimlar`/`eksikAdimlar` hepsinde.
- Maskeleme: telefon yalnız `+` ya da `0` ile başlar ve tarihleri (`2026-11-19`, `19.11.2026`) ile uzun sayıları yakalamaz; `ghp_`/`gho_`..., `github_pat_`, `sk-`, `AKIA`, JWT (`eyJ`), `Bearer ` desenleri eklendi; girdi/çıktı yolu ve hata alanı da maskelenir; ortak `testdata/maskele.json` vakaları genişledi.
- Karar defteri: `ekle()` önce `dogrula()` çağırır (bozuk zincire ekleme reddedilir); son kaydın hash'i `iz/defter.son` çapa dosyasında, kesilmiş defter `dogrula` ile kırmızı ("çapa uyuşmuyor"). Çapa yazım çökmesinde defterin en çok bir kayıt ilerisini tolere eder. Mevcut çapasız defterler çalışmaya devam eder, çapa ilk `ekle`de oluşur.

CI dakikası bitince kapılar yerelde de koşar (panel bulguları C4-C7, C16, C28, C29).

- `mimari_denetim.py` ürünlerde `kontrol` görevinin içinde (python-cli `gorev.py`, TS yığınları `npm run mimari`; sıra `kapi`, `iz`, `mimari`, ...) ve lefthook `pre-push`'ta (`check_gates` ile birlikte; godot-oyun hariç). CI yokken `--ci-yok` ya da `CI_YOK=1` yalnız `ci.yml` etiket denetimini atlar, kalan kurallar koşar. AGENTS.md'deki "CI ayrıca koşar" cümlesi "kontrol içinde koşar" oldu.
- `check_gates`: yerel `.kapi-esikler.toml` ürüne gelen `scripts/kanonik-esikler.toml` (kaynak `ortak/esikler.toml`) ile karşılaştırılır; kanonikten gevşek her değer ihlaldir (üst sınırlarda büyük, `kapsama`/`mutasyon`/`llm_eval` gibi alt sınırlarda küçük; `mutasyon_dusuk/yuksek` rapor rengi olduğu için hariç). RISKS.md'deki "CI adımı yakalar" ifadesi gerçeğe çevrildi: iki dosya ve betik birlikte değişirse yine geçer.
- `check_gates`: `dal_sayisi` GEREKLI; ruff `PLR0912` seçili olmalı ve `max-branches` verilmiş, `dal_sayisi`'nı aşmamış olmalı (python-cli `pyproject.toml` `PLR0912`'yi açıkça seçer).
- `check_gates`: taban artışı bayraksız da yakalanır: `git show HEAD:.kapi-taban.json`, `@{upstream}` ve `origin/main` tabanlarından artan tür ihlaldir (git ya da dosya yoksa adım atlanır; `--onceki-taban` verilirse yalnız o). Taban ve kanonik karşılaştırması yeni `scripts/kapi_esik.py` modülünde (uzunluk sınırı); ruff `S603/S607` istisnası alır.
- Yeni `scripts/yerel_kontrol.py` (her yığın, `ortak/betikler/yerel_kontrol.py`): `is-akisi` (`arac.py` ile actionlint ve zizmor `--offline`; indirme/ağ yoksa "ATLANDI" mesajı, sha256 uyuşmazlığı kırmızı) ve `araclar` (kurulu gitleaks `arac.py`'deki sabit sürümle aynı değilse kırmızı; lefthook kancası kurulu değilse yalnız UYARI). Python yığınlarında `gorev is-akisi|araclar`, TS yığınlarında `npm run is-akisi|araclar`; ikisi de `kontrol`'da.
- Testler: `test_yerel_kontrol.py`, `test_baglama.py`, `test_check_gates.py` (kanonik eşik, git tabanı), `test_mimari_denetim.py` (`--ci-yok`).

## v0.6.0 (2026-11-19)

Shell sıfır (K36) ve iz ürünlere bağlı (K37). Aşağıdaki maddeler ve altındaki daha önce yayınlanmamış yığınlar (godot-oyun, ts-kutuphane, hono-ssr, veritabani) bu sürümle çıkar.

- **Kırıcı:** depoda ve üretilen ürünlerde `.sh`, `.sh.jinja` ve `Makefile` yok; `betikler/test_gorev.py` istisna listesi **boş** ve bunu ayrıca sınar, iş akışlarında çok satırlı `run: |` bloğu da kırmızıdır.
- **Kırıcı:** `scripts/arac.sh` yerine `scripts/arac.py` (stdlib Python, `ortak/betikler/arac.py`'den include; godot-oyun dahil her yığın): aynı sürüm ve sha256 tablosu (actionlint 1.7.12, zizmor 1.32.0, oasdiff 1.39.0) + gitleaks 8.30.1, aynı önbellek, sha256 uyuşmazlığı/bilinmeyen araç çıkış 1, aracın çıkış kodu aynen; zizmor yalnız `--offline`. Testleri `ortak/betikler/test_arac.py`. `copier update` `arac.sh`'yi siler.
- **Kırıcı:** `ci_surum` öntanımı `v0.6.0`: `node-kontrol` / `python-kontrol` üründe `scripts/arac.py` ve yeni `scripts/ci_adim.py` (`kapi`: PR'da taban `.kapi-taban.json` ile check_gates + mimari_denetim; `oasdiff`: taban daldaki OpenAPI ile breaking) ister. `sir.yml` gitleaks'i `arac.py gitleaks` ile indirir (girdi `arac`, öntanım `scripts/arac.py`; kök `ortak/betikler/arac.py` verir). `denetim.yml`, `mutasyon.yml` `if:` koşullu tek satırlık adımlar; `duman.yml` matrisi `gorev.py kombinasyonlar --json`; `site-denetim.yml`, python `surum.yml`, vite-react `masaustu-surum.yml` tek satır.
- Kapı kırma senaryoları (`betikler/kir/`) hepsi Python (`<yigin>[.<ek>].py`, `ortak.<ek>.py`); `gorev.py` yalnız `.py` kabul eder. Taşıma eski betiklerle 20 kombinasyonda senaryo başına dosya ağacı, git durumu ve çıkış kodu karşılaştırılarak doğrulandı (rastgele içerikli `worker-kb-asimi` dışında birebir); senaryo listesi `betikler/kir_liste_altin.json` altın dosyasıyla testte korunur.
- `tipler:kontrol` (hono-workers, astro-site, hono-ssr) satır içi shell yerine `scripts/tipler-kontrol.ts` (aynı mesaj, kırmızıda eski dosya geri konur).
- **iz bağlama (K37):** her ürün `iz/` taşır (ortak/iz'den include; Python yığınları `iz/*.py`, TS yığınları `iz/*.ts`, Node 24 tip ayıklamayla derlemesiz). TS `npm run kontrol` = `node scripts/kontrol.ts <kapılar>`; python-cli ve godot-oyun `scripts/gorev.py kontrol` `iz.kapilari_kos` ile. Her kapı `.iz/kosular/<koşu>.jsonl` adımıdır (kırmızı kapı `sonuc: hata`), sonda `iz kontrol --gerekli <kapılar>`: kayıtsız adım kırmızı. Yeni `iz` kapısı karar defterinin hash zincirini doğrular. `.iz/` ve `iz/*.kilit` gitignore'da.
- Karar defteri `iz/defter.jsonl` ürünlerde boş başlar; `copier.yml` `_skip_if_exists` ile güncellemede ezilmez.
- `ortak/iz`: defter yazımı kilitli (panel bulgusu: eşzamanlı yazma zinciri bozuyordu): Python `fcntl.flock`, TS `O_EXCL` kilit dosyası (bayat kilit 30 sn); iki dilde 8 süreçli eşzamanlı yazma testi. TS `.ts` uzantılı import'larla doğrudan `node` ile koşar; yeni TS `cli.ts` (`kontrol`, `defter-dogrula`), `kontrol.ts` (`eksikAdimlar`), `kapi.ts` (`kapilariKos`); Python `iz.kapilari_kos`, tam tip notasyonu (pyright strict). Testler kök `gorev.py ortak-test` ve kök CI'da koşar.
- `check_gates`: kök `iz/` dışlaması (şablon kopyası) kaynak dışlamak sayılmaz; `kapi_ek` boyut kapısını iki kontrol biçiminde de (`node scripts/kontrol.ts ... boyut` ya da `npm run boyut`) tanır.

- Yeni yığın `godot-oyun` (küçük kişisel masaüstü oyunları): Godot 4.7, statik tipli GDScript (`untyped_declaration` ve `unsafe_*` hata),
  GUT 9.7.1 başsız (`--headless --audio-driver Dummy`, önce `--import`), gdformat/gdlint (gdtoolkit 4.5.0), `scripts/gd_olcum.py`
  (fonksiyon uzunluğu, iç içe blok, gdradon döngüsel karmaşıklık; eşikler `esikler.toml`dan), `scripts/kapi.py`, duman (ana sahne 60 kare),
  başsız Linux + Windows dışa aktarım (`export_presets.cfg`), itch.io butler `yayinla` (yalnız yazdırır; `--onayla` ile elle),
  sürüm tek kaynak `project.godot` `config/version`, iz adım günlüğü her görevde ve dışa aktarım çıktılarında. Sorular `godot_render`, `itch_hedef`.
  Kombinasyon `godot-oyun-prototip`; Godot yoksa Godot adımları açık mesajla atlanır. İlham: `docs/ilham/godot-oyun.md`.
- `ortak/iz`: `python -m iz koken` düzeltildi (paket `koken` fonksiyonu modülü gölgeliyordu); CLI testi eklendi.
- Yeni yığın `ts-kutuphane` (npm paketi): yalnız ESM, düz `tsc` derleme (`tsconfig.build.json`), vitest, `npm run paket` = derleme + `publint --strict` + `attw --pack . --profile esm-only` (`npm run kontrol`'ün son adımı), `npm version` + elle CHANGELOG, `deploy` seçiliyse yalnız elle tetiklenen `yayin.yml` (npm trusted publishing/OIDC, provenance; token yok). Kararlar ürünün ADR 0002-0003'ünde.
- `ts-kutuphane` `mcp` profili: resmî MCP TypeScript SDK v2 (`@modelcontextprotocol/server`), zod şemalı araç + kaynak, stdio `bin`, isteğe bağlı yerel durumsuz Streamable HTTP (Host/Origin denetimi, yalnız 127.0.0.1), `docs/mcp-araclar.json` araç sözleşmesi anlık görüntüsü ve bellek içi istemciyle sözleşme testleri, MCP Inspector komutları (`mcp:inspector`, `mcp:araclar`), RISKS.md'de istem enjeksiyonu / araç zehirleme / izin notları (ADR 0004).
- Kombinasyonlar `ts-kutuphane-prototip`, `ts-kutuphane-prototip-mcp`; kabul testi `ortak/betikler/kabul.ts-kutuphane.test.mjs`; ilham araştırması `docs/ilham/ts-kutuphane-mcp.md`.
- Yeni yığın `hono-ssr` (dinamik web / tam yığın): Hono + `hono/jsx` SSR, Cloudflare Workers + D1 (AB), e-posta/parola girişi (PBKDF2-SHA256 WebCrypto, Workers üst sınırı 100000 tekrar), D1'de SHA-256 özetli kayan oturumlar, `__Host-` çerez, CSRF (Origin + SameSite), giriş/kayıt hız sınırı (`GIRIS_SINIRI`), JS'siz formlar (PRG), örnek `notlar` özelliği; vitest birim + kenar (`@cloudflare/vitest-plugin`, gerçek D1 ve hız sınırı), Playwright e2e (JS açık ve kapalı, axe). Kombinasyonlar `hono-ssr-prototip`, `hono-ssr-urun`. Seçim ve kaynaklar `docs/ilham/fullstack-web.md`.
- Kapı kırma betikleri Python olabilir (`betikler/kir/<yigin>[.<ek>].py`; K36): `gorev.py` yorumlayıcıyı uzantıdan seçer; ilk Python betikleri `hono-ssr.py`, `hono-ssr.mimari.py`, `hono-ssr.worker.py`.
- `check_gates` ve `kapi_ek` (Worker boyut bütçesi) `hono-ssr`'ı tanır; kabul testleri yığın listelerine eklendi.
- `veritabani` profili, hono-workers: Drizzle ORM 0.45 (`src/db/sema.ts`, `links` adaptörü Drizzle ile), göçler `wrangler d1 migrations` (elle SQL); `src/db/sema.test.ts` göçleri `node:sqlite`'a uygulayıp şemayla karşılaştırır (göçsüz şema değişikliği kırmızı); `tohum/tohum.sql` + `npm run db:tohum`; `npm run db:yedek` (`wrangler d1 export`, tarihli dosya); Time Travel, jurisdiction ve ücretsiz kota notu README ve ADR 0012'de; `minify: true` (Drizzle +~20 kB gzip, `worker_kb` korunur). `package-lock.json` artık `package-lock.json.jinja` (profil blokları koşullu).
- `veritabani` profili, python-cli: SQLAlchemy 2.1 + Alembic 1.20 (`db/sema.py`, paket içi göçler, `render_as_batch`), `alembic check` testi (göçsüz şema değişikliği kırmızı), `downgrade()` yasak (ileri-only), `db yukselt|tohum|yedek` komutları (SQLite çevrimiçi yedek API'si), ADR 0013; `uv.lock.jinja` profil blokları koşullu.
- Ortak `goc_kapisi.py` (veritabani profili) (`npm run goc` / `scripts.gorev goc`): göç adı `NNNN_ad`, numara boşluksuz, down göçü yok, tabandaki göç değişmez/silinmez.
- Yeni kombinasyonlar `hono-workers-urun-veritabani`, `python-cli-urun-veritabani`.
- İlham ve kaynaklar: `docs/ilham/veritabani.md`.

## v0.5.0 (2026-11-19)

K36 göçü: Make ve shell görev girişleri kalkar; görev girişleri Python ya da TypeScript, testli.

- **Kırıcı:** ürünlerde `make` yok. hono-workers, vite-react, astro-site: `make <ad>` yerine `npm run <ad>` (`make kur` yerine `npm run kur`, `make lint-duzelt` yerine `npm run lint:duzelt`, `make openapi` yerine `npm run openapi:yaz`, `make tipler-kontrol` yerine `npm run tipler:kontrol`). python-cli: `make <ad>` yerine `uv run python -m scripts.gorev <ad>` (`scripts/gorev.py`; `make kurulum` yerine `... gorev kurulum`). Kapı adları ve seviye/profil koşulları aynıdır. `copier update` ürünlerden `Makefile`ı siler; lefthook, CI ve belgelerdeki çağrıları yeni komutlarla değiştirin.
- Kök: `Makefile` ve `betikler/uret-ve-dene.sh` yerine `betikler/gorev.py` (alt komutlar `kontrol`, `ortak-test`, `uret`, `e2e`, `kombinasyonlar`, `dene`); `kontrol` kombinasyonları varsayılan 3 paralel koşar (`--j`), `--kombinasyon <ad>` tek kombinasyon seçer. Birim testleri `betikler/test_gorev.py`.
- `ortak/iz/` (K37): bağımlılıksız iz kütüphanesi, Python + TypeScript eş uygulama; adım günlüğü, hash zincirli karar defteri, köken kartı, maskeleme, altın dosyalı çapraz test.
- `--kombinasyon` tekrarlanabilir.
- `check_gates` uzunluk sınırlarını `Makefile` yerine `scripts/gorev.py`den okur.
- Depoda `Makefile` kalmadığı test edilir (`test_gorev.py`); `betikler/kir/*.sh` ve `arac.sh` ayrı işte taşınacak.

## v0.4.0 (2026-11-19)

GitHub araştırmasından çıkan kapılar. Her kapı `betikler/kir/` senaryosuyla bilerek kırılıp kırmızı görülür.

- Mimari kurallar araçla denetlenir (temiz-mimari kural 5 ve 8):
  - python-cli: import-linter `acyclic_siblings` (`shared` ve `features.*`), `protected` (adaptörler yalnız `cli` bağlama noktasından), `private_modules`; her sözleşmede `broken_contract_guidance` (`check_gates` varlığını zorunlu tutar, silinirse KAPI UYUMU KIRMIZI).
  - TypeScript (dependency-cruiser): adaptör/depo dosyalarını yalnız bağlama noktası import eder (kural 8; hono-workers, vite-react, astro-site), `couldNotResolve` hata, `no-orphans`, `required` kuralı `routes-zod-ister` (hono-workers; kural 5), `circular` + `scope: folder`; her kuralda düzeltme yönünü veren `comment`.
  - Üretilen kurallar metninde "Araçla denetim" tablosu.
- Çakışma kalıntısı kapısı: satır başında `<<<<<<<`, `>>>>>>>`, tam 7 karakterlik `=======` ve `*.rej` / `*.orig` dosyaları; `check_gates` ve lefthook pre-commit (`scripts/kapi_ek.py`).
- Worker tip kayması (hono-workers, astro-site): `worker-configuration.d.ts` commit'lenir (`npm run tipler`), kontrol yeniden üretip karşılaştırır; `wrangler deploy --dry-run` (ağsız) kontrolde; telemetri kapalı.
- hono-workers: `docs/openapi.json` anlık görüntüsü (`npm run openapi:yaz`), test farkta kırar; PR'da `oasdiff breaking --fail-on ERR` (`node-kontrol.yml` `openapi` girdisi).
- Paket boyutu bütçesi: size-limit (vite-react `dist` ve `dist-tek`), hono-workers worker paketi (`worker-boyutu`); eşikler `esikler.toml` `paket_kb` ve `worker_kb`; gevşetme `check_gates`ta KAPI UYUMU KIRMIZI.
- python-cli: deptry (bildirilmemiş, kullanılmayan, geçişli bağımlılık) `make kontrol`ün parçası.
- İş akışı güvenliği: zizmor (`--offline`) kök CI'da ve `node-kontrol` / `python-kontrol` üzerinden ürünlerde actionlint'in yanında; `ortak/betikler/arac.sh` actionlint 1.7.12, zizmor 1.32.0, oasdiff 1.39.0 araçlarını linux-x64 için sürüm ve sha256 sabit indirir; bulgular düzeltildi (yayın işlerinde `package-manager-cache: false`), kalan bastırma gerekçeli.
- vite-react masaüstü: `tauri.conf.json` macOS `signingIdentity: "-"` (ad-hoc imza), `tauri-dogrula` denetler.
- copier: `_message_after_update`, boş `_migrations` iskeleti, `ci_surum` öntanımlı `v0.4.0`.
- Kök: `uret-ve-dene.sh` `onceki` adımı (son etiketten çalışma ağacına `copier update`), `guncelle` adımı; günlük `duman.yml` (en yeni bağımlılıklarla her kombinasyon, PR'ı engellemez).
- Etiket atılana kadar `v0.4.0`'a bağlı ürün CI'ı çözülemez (README "Alp'in elle yapacağı adımlar").

## v0.3.0 (2026-11-19)

- Yeni yığın `astro-site` (Astro + Cloudflare Worker; modüller `blog`, `waitlist`, `alt-alan`), hono `zamanli`/`llm`, python `llm`/`belge` profilleri, vite-react `platform` katmanı (PWA, isteğe bağlı Tauri masaüstü kabuğu).
- Kombinasyon dizini (`betikler/kombinasyonlar/`) ve kapı kırma eklentileri (`betikler/kir/`); `site-denetim.yml` (Lighthouse CI, lychee).

## v0.2.0 (2026-11-19)

- Deterministik kapılar: Biome, complexipy, jscpd, tek eşik kaynağı `ortak/esikler.toml`, `check_gates` (kapı uyumu) ve `mimari_denetim`; gitleaks CLI + sha256.
- `ci_surum` öntanımlı `v0.2.0`.

## v0.1.0 (2026-11-19)

- copier tek kaynak: `hono-workers`, `python-cli`, `vite-react` yığınları, ortak `ortak/` parçaları, yeniden kullanılır CI (`node-kontrol`, `python-kontrol`, `mutasyon`, `denetim`, `sir`), kök CI ve `make kontrol`.
