class_name CeviriDenetimi
extends RefCounted
## Çeviri tablosunun denetimi: eksik, boş, çevrilmemiş, yer tutucusu farklı. Pakete girmez.

const TUTUCU: String = "%[-+0-9.*]*[a-zA-Z]|\\{\\w*\\}"
const KULLANIM: String = '\\btr\\("(\\w+)"|(?m)^text = "([A-Z][A-Z0-9]*_[A-Z0-9_]+)"$'


## Oyunun her dilinde, her anahtar için sorunlar; temiz tabloda boş.
static func hatalar(
	tablo: Dictionary[String, Dictionary], diller: PackedStringArray
) -> PackedStringArray:
	var sonuc: PackedStringArray = []
	for anahtar: String in tablo:
		var ilk: String = str(tablo[anahtar].get(diller[0], ""))
		for dil: String in diller:
			var metin: String = str(tablo[anahtar].get(dil, ""))
			var neden: String = _neden(metin, ilk, anahtar)
			if not neden.is_empty():
				sonuc.append("%s %s: %s" % [anahtar, dil, neden])
	return sonuc


static func _neden(metin: String, ilk: String, anahtar: String) -> String:
	if metin.strip_edges().is_empty():
		return "boş ya da yok"
	if metin == anahtar:
		return "anahtarın kendisi"
	if tutucular(metin) != tutucular(ilk):
		return "yer tutucuları farklı: %s, %s" % [tutucular(metin), tutucular(ilk)]
	if yalniz_yuzde(metin):
		return "yalnız % işareti; biçimlenen metinde %% yazılır"
	return ""


## Sırasıyla: biçimleme sıraya göre doldurur, yer değiştiren `%d` ile `%s` oyunda hata verir.
static func tutucular(metin: String) -> PackedStringArray:
	var sonuc: PackedStringArray = []
	for bulunan: RegExMatch in RegEx.create_from_string(TUTUCU).search_all(metin.replace("%%", "")):
		sonuc.append(bulunan.get_string())
	return sonuc


## `"%d puan, %50" % 3` çalışırken bozulur; yer tutucusu olmayan metinde % serbesttir.
static func yalniz_yuzde(metin: String) -> bool:
	var temiz: String = metin.replace("%%", "")
	for tutucu: String in tutucular(metin):
		temiz = temiz.replace(tutucu, "")
	return not tutucular(metin).is_empty() and "%" in temiz


## Betikte `tr("ANAHTAR")`, sahnede `text = "ANAHTAR"` ile istenenler.
static func kullanilanlar(kaynak: String) -> PackedStringArray:
	var sonuc: PackedStringArray = []
	var yorumsuz: String = RegEx.create_from_string("(?m)^\\s*#.*$").sub(kaynak, "", true)
	for bulunan: RegExMatch in RegEx.create_from_string(KULLANIM).search_all(yorumsuz):
		sonuc.append("".join([bulunan.get_string(1), bulunan.get_string(2)]))
	return sonuc
