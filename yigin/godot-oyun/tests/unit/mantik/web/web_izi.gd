class_name WebIzi
extends RefCounted
## Web çekirdeğinin altın kaydını Godot çekirdeğiyle yeniden oynar ve ilk farkı söyler.
## Kaydı `tests/veri/web_izi_uret.mjs` yazar.

const BICIM: int = 1


## Dosya yoksa ya da JSON sözlüğü değilse boş döner; `fark` bunu kırmızı sayar.
static func oku(yol: String) -> Dictionary:
	var json: JSON = JSON.new()
	var hata: Error = json.parse(FileAccess.get_file_as_string(yol))
	return json.data if hata == OK and json.data is Dictionary else {}


## `ac(tohum: int) -> WebCekirdegi` yeni tur açar. Fark yoksa boş metin döner.
## `sapma` yalnız kesirli oyunda verilir (ör. 1e-6); tam sayılı oyunda sıfır kalır.
static func fark(kayit: Dictionary, ac: Callable, sapma: float = 0.0) -> String:
	var turlar: Array = kayit.get("turlar", [])
	if kayit.get("bicim") != BICIM or turlar.is_empty():
		return "kayıt okunamadı, boş ya da biçimi %d değil" % BICIM
	for tur: Dictionary in turlar:
		var tohum: int = tur["tohum"]
		var cekirdek: WebCekirdegi = ac.call(tohum)
		var bulunan: String = _tur_farki(tur, cekirdek, sapma)
		if bulunan:
			return "tohum %d, %s" % [tohum, bulunan]
	return ""


static func _tur_farki(tur: Dictionary, cekirdek: WebCekirdegi, sapma: float) -> String:
	var bulunan: String = _deger_farki("ozet", tur["bas"], cekirdek.ozet(), sapma)
	if bulunan:
		return "başlangıç, " + bulunan
	var adimlar: Array = tur["adimlar"]
	for sira: int in adimlar.size():
		bulunan = _adim_farki(adimlar[sira], cekirdek, sapma)
		if bulunan:
			return "adım %d, %s" % [sira + 1, bulunan]
	return _deger_farki("bitti", tur["bitti"], cekirdek.bitti(), sapma)


static func _adim_farki(adim: Variant, cekirdek: WebCekirdegi, sapma: float) -> String:
	var kayit: Dictionary = adim
	var bulunan: String = _deger_farki("hamleler", kayit["hamleler"], cekirdek.hamleler(), sapma)
	if bulunan:
		return bulunan
	if not cekirdek.oyna(kayit["hamle"]):
		return "webde oynanan hamle reddedildi: %s" % JSON.stringify(kayit["hamle"])
	return _deger_farki("ozet", kayit["ozet"], cekirdek.ozet(), sapma)


static func _deger_farki(yer: String, web: Variant, godot: Variant, sapma: float) -> String:
	# JSON'dan geçince paketli dizi dizi, tam sayı ondalıklı olur: kayıtla aynı türler
	return _fark(yer, web, JSON.parse_string(JSON.stringify(godot, "", false, true)), sapma)


static func _fark(yer: String, web: Variant, godot: Variant, sapma: float) -> String:
	if web is Dictionary and godot is Dictionary:
		return _sozluk_farki(yer, web, godot, sapma)
	if web is Array and godot is Array:
		return _dizi_farki(yer, web, godot, sapma)
	if web is float and godot is float:
		var a: float = web
		var b: float = godot
		if absf(a - b) <= sapma:
			return ""
	elif typeof(web) == typeof(godot) and web == godot:
		return ""
	return "%s: webde %s, Godot'da %s" % [yer, JSON.stringify(web), JSON.stringify(godot)]


static func _sozluk_farki(yer: String, web: Variant, godot: Variant, sapma: float) -> String:
	var a: Dictionary = web
	var b: Dictionary = godot
	for ad: String in a.merged(b):
		if not (a.has(ad) and b.has(ad)):
			return "%s.%s: yalnız %s var" % [yer, ad, "webde" if a.has(ad) else "Godot'da"]
		var bulunan: String = _fark("%s.%s" % [yer, ad], a[ad], b[ad], sapma)
		if bulunan:
			return bulunan
	return ""


static func _dizi_farki(yer: String, web: Variant, godot: Variant, sapma: float) -> String:
	var a: Array = web
	var b: Array = godot
	for sira: int in mini(a.size(), b.size()):
		var bulunan: String = _fark("%s[%d]" % [yer, sira], a[sira], b[sira], sapma)
		if bulunan:
			return bulunan
	if a.size() != b.size():
		return "%s: webde %d, Godot'da %d öge" % [yer, a.size(), b.size()]
	return ""
