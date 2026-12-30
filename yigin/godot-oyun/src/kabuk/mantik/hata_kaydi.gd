class_name HataKaydi
extends RefCounted
## Son hataların kısa listesi. Boyu sınırlıdır, aynı hata bir satırda sayılır, satıra girmeden önce
## klasör yolu, adres, e-posta ve uzun kimlikler silinir. Dosyayı ve motoru bilmez.

const EN_COK: int = 20
const EN_UZUN: int = 400
## Desen → yerine geçen; sırayla uygulanır. `res://` ve `user://` yolları oyunundur, kalır.
const SILINEN: Dictionary[String, String] = {
	"\\s+": " ",
	"\\b(?:https?|file|content)://\\S+": "‹adres›",
	'(?<![\\w:/.])(?:[A-Za-z]:)?[\\\\/](?:[^\\\\/:*?"<>|]+[\\\\/])+': "‹klasör›/",
	"[^\\s@]+@[^\\s@]+\\.\\w+": "‹e-posta›",
	"\\b\\d{1,3}(?:\\.\\d{1,3}){3}\\b": "‹ip›",
	"\\b(?=\\w*\\d)[\\w-]{24,}": "‹kimlik›",
}

var _kac: Dictionary[String, int] = {}
var _bu_acilista: Dictionary[String, int] = {}


## `metin()`in yazdığını geri okur; bozuk satır atlanır.
static func coz(yazi: String) -> HataKaydi:
	var kayit: HataKaydi = HataKaydi.new()
	for satir: String in yazi.split("\n"):
		var kac: int = satir.get_slice("x ", 0).to_int()
		if kac > 0 and satir.begins_with("%dx " % kac):
			kayit._koy(satir.trim_prefix("%dx " % kac), kac)
	return kayit


static func temizle(ham: String) -> String:
	var temiz: String = ham
	for desen: String in SILINEN:
		temiz = RegEx.create_from_string(desen).sub(temiz, SILINEN[desen], true)
	return temiz.strip_edges().left(EN_UZUN)


## `true`: dosya yenilensin. Her karede yinelenen hata diski her karede yazdırmaz: bu açılışta
## yalnız 1, 2, 4, 8… kez olunca.
func ekle(ham: String) -> bool:
	var satir: String = temizle(ham)
	var kac: int = _kac.get(satir, 0) + 1
	_koy(satir, kac)
	var simdi: int = _bu_acilista.get(satir, 1)
	_bu_acilista[satir] = simdi + 1
	return nearest_po2(simdi) == simdi


## Satır başına bir hata, en yenisi sonda: `3x …`. Hata yoksa boş.
func metin() -> String:
	var satirlar: PackedStringArray = []
	for satir: String in _kac:
		satirlar.append("%dx %s" % [_kac[satir], satir])
	return "\n".join(satirlar)


func _koy(satir: String, kac: int) -> void:
	_kac.erase(satir)
	_kac[satir] = kac
	if _kac.size() > EN_COK:
		var en_eski: String = _kac.keys()[0]
		_kac.erase(en_eski)
		_bu_acilista.erase(en_eski)
