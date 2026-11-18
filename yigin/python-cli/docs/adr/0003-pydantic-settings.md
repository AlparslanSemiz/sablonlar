# 0003: Yapılandırma için pydantic-settings

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

Kural: env değişkenleri açılışta doğrulanır, eksik ya da bozuk değer canlıda değil açılışta patlar (`kod-kalitesi.md` bölüm 4).

## Karar

`pydantic-settings` (2.16.3, son sürüm 2026-11-13) ile `Settings` sınıfı kullanılır; `ValidationError` `cli.main` içinde yakalanır.

## Değerlendirilen seçenekler

- **Varsayılan: pydantic-settings.** Tip dönüşümü, `Literal` ve `Path` doğrulaması, `.env` desteği; yalnız bu bağımlılık (ve pydantic) eklenir.
- **dataclass + elle doğrulama:** sıfır bağımlılık; ama `.env`, tür dönüşümü ve hata mesajları elle yazılır, tekrar eder.
- **os.environ doğrudan:** doğrulama yok; kural ihlali.

## Sonuçlar

- \+ Tek doğruluk kaynağı şema; hata mesajı alan adını söyler.
- − Çalışma zamanı bağımlılığı (pydantic-core derlenmiş paket).

## Çıkış planı

`Settings` tek dosyada (`shared/config.py`); dataclass'a geçiş yarım gün sürer.
