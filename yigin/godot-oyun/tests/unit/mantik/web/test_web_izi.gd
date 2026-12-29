extends GutTest
## Karşılaştırıcı farkı gerçekten görüyor mu: küçük bir sayaç turu ve bozulmuş kayıtları.


class Sayac:
	extends WebCekirdegi
	var sayi: int

	func _init(tohum: int) -> void:
		sayi = tohum

	func hamleler() -> Array:
		return [] if bitti() else [1, 2]

	func oyna(hamle: Variant) -> bool:
		var kac: int = hamle
		sayi += kac
		return kac in [1, 2]

	func bitti() -> bool:
		return sayi >= 6

	func ozet() -> Dictionary:
		return {"sayi": sayi, "yari": sayi / 2.0, "yol": PackedInt32Array([sayi, 0]), "ad": "x"}


func _ozet(sayi: float) -> Dictionary:
	return {"sayi": sayi, "yari": sayi / 2.0, "yol": [sayi, 0.0], "ad": "x"}


## Dosyadan okunmuş gibi: bütün sayılar ondalıklı. 3 tohumundan 1, sonra 2 oynanır, tur biter.
func _kayit() -> Dictionary:
	var hamleler: Array = [1.0, 2.0]
	var ilk: Dictionary = {"hamleler": hamleler, "hamle": 1.0, "ozet": _ozet(4.0)}
	var son: Dictionary = {"hamleler": hamleler.duplicate(), "hamle": 2.0, "ozet": _ozet(6.0)}
	var tur: Dictionary = {"tohum": 3.0, "bas": _ozet(3.0), "adimlar": [ilk, son], "bitti": true}
	return {"bicim": 1.0, "turlar": [tur]}


func _fark(kayit: Dictionary, sapma: float = 0.0) -> String:
	return WebIzi.fark(kayit, func(tohum: int) -> WebCekirdegi: return Sayac.new(tohum), sapma)


func test_ayni_kayitta_fark_yok() -> void:
	assert_eq(_fark(_kayit()), "")


func test_ilk_farkin_tohumu_adimi_ve_alani_yazilir() -> void:
	var beklenenler: Dictionary[Array, String] = {
		["bas", "sayi", 9.0]: "tohum 3, başlangıç, ozet.sayi: webde 9.0, Godot'da 3.0",
		["adimlar", 0, "hamleler", 1, 3.0]: "tohum 3, adım 1, hamleler[1]: webde 3.0, Godot'da 2.0",
		["adimlar", 0, "hamleler", [1.0]]: "tohum 3, adım 1, hamleler: webde 1, Godot'da 2 öge",
		["adimlar", 0, "hamle", 5.0]: "tohum 3, adım 1, webde oynanan hamle reddedildi: 5.0",
		["adimlar", 1, "ozet", "yol", 1, 7.0]:
		"tohum 3, adım 2, ozet.yol[1]: webde 7.0, Godot'da 0.0",
		["adimlar", 1, "ozet", "ad", "y"]: 'tohum 3, adım 2, ozet.ad: webde "y", Godot\'da "x"',
		["adimlar", 1, "ozet", "ad", 1.0]: 'tohum 3, adım 2, ozet.ad: webde 1.0, Godot\'da "x"',
		["adimlar", 1, "ozet", "can", 1.0]: "tohum 3, adım 2, ozet.can: yalnız webde var",
		["adimlar", 1, "ozet", {}]: "tohum 3, adım 2, ozet.sayi: yalnız Godot'da var",
		["bitti", false]: "tohum 3, bitti: webde false, Godot'da true",
	}
	for bozma: Array in beklenenler:
		var kayit: Dictionary = _kayit()
		var turlar: Array = kayit["turlar"]
		_yaz(turlar[0], bozma)
		assert_eq(_fark(kayit), beklenenler[bozma])


## Bozmanın son ögesi yeni değer, öncekiler onun yolu.
func _yaz(kok: Variant, bozma: Array) -> void:
	var yer: Variant = kok
	for ad: Variant in bozma.slice(0, -2):
		yer = yer[ad]
	yer[bozma[-2]] = bozma[-1]


func test_sapma_yalniz_istenince_ve_sinirina_kadar_gecer() -> void:
	var kayit: Dictionary = _kayit()
	_yaz(kayit, ["turlar", 0, "bas", "yari", 1.25])
	assert_ne(_fark(kayit), "")
	assert_eq(_fark(kayit, 0.25), "")
	assert_ne(_fark(kayit, 0.125), "")


func test_okunamayan_bos_ve_baska_bicimdeki_kayit_kirmizi() -> void:
	assert_eq(WebIzi.oku("res://yok.json"), {})
	assert_eq(WebIzi.oku("res://tests/unit/mantik/web/web_izi.gd"), {})
	for kayit: Dictionary in [{}, {"bicim": 1.0, "turlar": []}, {"bicim": 2.0, "turlar": [{}]}]:
		assert_string_contains(_fark(kayit), "kayıt okunamadı, boş ya da biçimi 1 değil")
