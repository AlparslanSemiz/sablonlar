@abstract class_name Mac
extends RefCounted
## İki kişilik bir maç: kime karşı oynandığı ve baştan beri oynanan hamleler. Kayıt ve geri alma
## yalnız hamle listesini tutar; tur yeniden oynanarak kurulur, bozuk kayıttan kural dışı durum
## çıkamaz. Oyun genişletir, dört işlevi yazar: `_ac`, `_hamle`, `_sira`, `_bitti`.

enum Kip { IKI_KISI, KOLAY, ORTA, ZOR }

## Bilgisayarın oynadığı taraf; insan hep 0'dır.
const BILGISAYAR: int = 1

var kip: Kip
var baslayan: int
var gecmis: PackedInt32Array = []


func _init(ilk: int, yeni_kip: Kip) -> void:
	baslayan = ilk & 1
	kip = yeni_kip
	_ac()


## Başlangıç durumundaki yeni tur; ilk hamle `baslayan`ındır.
@abstract func _ac() -> void

## Geçersiz hamle hiçbir şeyi değiştirmez, `false` döner.
@abstract func _hamle(hamle: int) -> bool

@abstract func _sira() -> int

@abstract func _bitti() -> bool


func durum() -> Dictionary:
	return {"kip": int(kip), "baslayan": baslayan, "gecmis": gecmis.duplicate()}


## Kayıt dışarıdan gelir, güvenilmez: biçimi ya da bir hamlesi yanlışsa `false`, maç atılmalıdır.
func yukle(kayit: Dictionary) -> bool:
	var ornek: Dictionary = durum()
	for ad: String in ornek:
		if typeof(kayit.get(ad)) != typeof(ornek[ad]):
			return false
	var ilk: int = kayit["baslayan"]
	var eski_kip: int = kayit["kip"]
	if eski_kip not in Kip.values() or ilk not in [0, 1]:
		return false
	kip = eski_kip as Kip
	baslayan = ilk
	var hamleler: PackedInt32Array = kayit["gecmis"]
	return _yeniden(hamleler)


func oyna(hamle: int) -> bool:
	if not _hamle(hamle):
		return false
	gecmis.append(hamle)
	return true


## Son hamleyi, bilgisayara karşı insanın son hamlesine dek hepsini geri alır. Hamle yoksa `false`.
func geri_al() -> bool:
	if gecmis.is_empty():
		return false
	_yeniden(gecmis.slice(0, -1))
	while bilgisayar_mi() and not gecmis.is_empty():
		_yeniden(gecmis.slice(0, -1))
	return true


## Şimdi bilgisayar mı oynayacak.
func bilgisayar_mi() -> bool:
	return kip != Kip.IKI_KISI and _sira() == BILGISAYAR and not _bitti()


func _yeniden(hamleler: PackedInt32Array) -> bool:
	_ac()
	gecmis = []
	for hamle: int in hamleler:
		if not oyna(hamle):
			return false
	return true
