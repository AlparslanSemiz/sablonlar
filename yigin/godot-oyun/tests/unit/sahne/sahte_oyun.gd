class_name SahteOyun
extends KabukOyunu
## Kabuğun gördüğü en küçük oyun: ne çağrıldığını tutar, turu bir sayıdır.

@export var surum: int = 1

var cagrilar: Array[String] = []
var sayi: int = 0
var rekor: int = 0
var ses: bool = true
## Ağaç dururken artmaz.
var kare: int = 0


static func sahne(surumu: int = 1) -> PackedScene:
	var oyun: SahteOyun = SahteOyun.new()
	oyun.surum = surumu
	oyun.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var paket: PackedScene = PackedScene.new()
	paket.pack(oyun)
	oyun.free()
	return paket


func _process(_sure: float) -> void:
	kare += 1


func baslat() -> void:
	cagrilar.append("baslat")
	sayi = 1


func gunluk_baslat(tohum: int) -> void:
	cagrilar.append("gunluk_baslat")
	sayi = tohum


func durum() -> Dictionary:
	return {} if sayi == 0 else {"sayi": sayi}


func surdur(kayit: Dictionary) -> bool:
	if not kayit.get("sayi") is int:
		return false
	cagrilar.append("surdur")
	sayi = kayit["sayi"]
	return true


func duraklat(durakta: bool) -> void:
	cagrilar.append("duraklat" if durakta else "yurut")


func ayar_degisti(ayarlar: Ayarlar) -> void:
	ses = ayarlar.ses


func ilerleme() -> Dictionary:
	return {"rekor": rekor}


func ilerleme_yukle(kayit: Dictionary) -> void:
	rekor = kayit.get("rekor", 0)


func kayit_surumu() -> int:
	return surum


## Sürüm 1'de tur bilgisinin adı `adet` idi.
func goc(_eski: int, veri: Dictionary) -> Dictionary:
	var tur: Dictionary = veri["tur"]
	veri["tur"] = {"sayi": tur.get("adet")}
	return veri
