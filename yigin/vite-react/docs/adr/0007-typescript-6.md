# 0007: TypeScript 6'da sabit (7.0 değil)

Tarih: 2026-11-18
Durum: Kabul edildi
Kapı: 2Y

## Bağlam

TypeScript 7.0.2 çıktı (yerel derleyici), ama dependency-cruiser 18.8 onun API'sini desteklemiyor: `depcruise` sessizce 0 modül tarayıp "ihlal yok" diyor, yani sınır kapısı görünmeden çalışmaz hale geliyor.

## Karar

`typescript@^6` kullanılır; dependency-cruiser `>=7.1` desteklediğinde yeniden bakılır.

## Değerlendirilen seçenekler

- **Varsayılan (en son sürüm, 7.0):** sınır kapısını kırdığı için olmaz.
- **TypeScript 6:** seçildi.

## Sonuçlar

- \+ Sınır denetimi gerçekten çalışır (kırılan örnekle kanıtlandı).
- − Yerel derleyicinin hız kazancı ertelenir.

## Dependabot

Dependabot'ta yalnız `typescript` paketinin major güncellemesi yok sayılır (`update-types: version-update:semver-major`); minor ve patch gelmeye devam eder, diğer paketlerde hiçbir güncelleme yok sayılmaz. Gerekçe: major atlayışı (7.0) sınır kapısını sessizce kırdığı için elle, kapı denenerek yapılmalıdır. Sınır betiği ayrıca 0 modül taranırsa kırmızıdır, yani atlama olsa bile fark edilir.

## Çıkış planı

`npm i -D typescript@^7.1`; `npm run sinir` çıktısında "0 modules" yoksa ve kapı kırılan örnekle çalışıyorsa tamam.
