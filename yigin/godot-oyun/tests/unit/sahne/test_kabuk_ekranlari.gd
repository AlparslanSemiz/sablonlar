extends KabukTesti
## Gerçek oyunla kabuğun her ekranı: çentikte, iki dilde, her boyda sığar; hedef 48 dp, yazı 12 sp.

const ACILIS: PackedScene = preload("res://src/ana/ana.tscn")
## Pencere → 1 dp'nin pikseli.
const EKRANLAR: Dictionary[Vector2i, float] = {
	Vector2i(320, 568): 1.0,
	Vector2i(360, 640): 1.0,
	Vector2i(390, 844): 1.0,
	Vector2i(720, 1600): 2.0,
	Vector2i(1080, 2400): 2.625,
	Vector2i(1600, 2560): 2.0,
	Vector2i(640, 360): 1.0,
	Vector2i(2400, 1080): 2.625,
	Vector2i(1280, 720): 1.0,
}
## Çentik payı, dp: dikeyde üst ve alt, yatayda iki yan ve alt çubuk.
const UC: float = 47.0
const ALT: float = 21.0
const YOLLAR: Dictionary[String, Array] = {
	"oyun": [],
	"duraklat": [KabukArayuzu.Istek.DURAKLAT],
	"ayarlar": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR],
	"onay": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.ONAY_ISTE],
	"sorun": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR, KabukArayuzu.Istek.SORUN],
	"tesekkur":
	[KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR, KabukArayuzu.Istek.TESEKKUR],
	"menu": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU],
	"gunluk": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU, KabukArayuzu.Istek.GUNLUK],
}

var _yogunluk: float
var _guvenli: Rect2


func after_each() -> void:
	super()
	_sahte_ceviri(false)


## Motorun sahte çevirisi: her metin en az %40 uzar, yer tutucular kalır. Almanca gibi uzun diller
## gelmeden taşan yeri gösterir.
func _sahte_ceviri(acik: bool) -> void:
	var on: String = "internationalization/pseudolocalization/"
	ProjectSettings.set_setting(on + "expansion_ratio", 0.4)
	ProjectSettings.set_setting(on + "replace_with_accents", false)
	TranslationServer.pseudolocalization_enabled = acik
	TranslationServer.reload_pseudolocalization()


func _ekranla_ac(ekran: Vector2i) -> void:
	_yogunluk = EKRANLAR[ekran]
	var uc: float = UC * _yogunluk
	_guvenli = Rect2(0, uc, ekran.x, ekran.y - 2 * uc)
	if ekran.x > ekran.y:
		_guvenli = Rect2(uc, 0, ekran.x - 2 * uc, ekran.y - ALT * _yogunluk)
	kaydi_sil()
	ac(ACILIS, ekran)
	var ana: Ana = kabuk.oyun
	for sahibi: Object in [kabuk, ana]:
		sahibi.set("guvenli_oku", func() -> Rect2: return _guvenli)
	kabuk.yogunluk_oku = func() -> float: return _yogunluk
	ana.resized.emit()
	kabuk._yerlestir()
	kabuk.ayarlar.az_hareket = true


func _git(ekran: String) -> void:
	while not kabuk.akis.oynaniyor():
		if kabuk.akis.ustte() == KabukAkisi.Ekran.MENU:
			kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
		else:
			kabuk.geri()
	for istek: KabukArayuzu.Istek in YOLLAR[ekran]:
		kabuk._on_istendi(istek)
	await wait_process_frames(3)


func _gorunenler() -> Array[Control]:
	var sonuc: Array[Control] = []
	for tur: String in ["Button", "Label", "PanelContainer"]:
		for aday: Node in kabuk._arayuz.find_children("*", tur, true, false):
			var parca: Control = aday
			if parca.is_visible_in_tree():
				sonuc.append(parca)
	return sonuc


func _sigar(parca: Control, nerede: String) -> void:
	var ad: String = "%s: %s %s" % [nerede, parca.get_class(), parca.get("text")]
	var kutu: Rect2 = piksel(parca)
	assert_true(_guvenli.grow(1).encloses(kutu), "%s çentikte ya da dışarıda: %s" % [ad, kutu])
	var gereken: Vector2 = parca.get_combined_minimum_size()
	assert_true(
		parca.size.x >= gereken.x - 0.5 and parca.size.y >= gereken.y - 0.5, ad + " taşıyor"
	)
	if parca is Button:
		assert_gte(minf(kutu.size.x, kutu.size.y) / _yogunluk, 47.9, ad + " parmağa küçük")
	if parca is Button or parca is Label:
		var boy: int = parca.get_theme_font_size("font_size")
		var olcek: float = kutu.size.y / parca.size.y
		assert_gte(boy * olcek / _yogunluk, 12.0, ad + " yazısı küçük")
	if parca is AyarSatiri:
		var satir: AyarSatiri = parca
		var yazi: float = (
			satir
			. get_theme_font("font")
			. get_string_size(
				satir.atr(satir.text),
				HORIZONTAL_ALIGNMENT_LEFT,
				-1,
				satir.get_theme_font_size("font_size")
			)
			. x
		)
		var kalan: float = satir.size.x - 2 * KabukTemasi.PAY - satir.sag_en()
		assert_lt(yazi + 8, kalan, ad + " sağdaki değere değiyor")


func test_her_ekran_oyunun_dillerinde_guvenli_alana_sigar() -> void:
	Ayarlar.diller = oyunun_dilleri
	for ekran: Vector2i in EKRANLAR:
		_ekranla_ac(ekran)
		for dil: String in Ayarlar.diller:
			while kabuk.ayarlar.dil != dil:
				kabuk._on_ayar_secildi("dil")
			for ad: String in YOLLAR:
				await _git(ad)
				var parcalar: Array[Control] = _gorunenler()
				assert_gt(parcalar.size(), 0)
				for parca: Control in parcalar:
					_sigar(parca, "%s %s %s" % [ekran, dil, ad])
		kapat()


func test_dugmeler_ust_uste_binmez() -> void:
	for ekran: Vector2i in EKRANLAR:
		_ekranla_ac(ekran)
		for ad: String in YOLLAR:
			await _git(ad)
			var kutular: Array[Rect2] = []
			for parca: Control in _gorunenler():
				if parca is Button:
					for oteki: Rect2 in kutular:
						assert_false(oteki.intersects(piksel(parca)), "%s %s" % [ekran, ad])
					kutular.append(piksel(parca))
		kapat()


## Oyunun parçaları duraklat düğmesinin köşesini boş bırakır.
func test_duraklat_dugmesi_oyunun_hicbir_parcasini_ortmez() -> void:
	for ekran: Vector2i in EKRANLAR:
		_ekranla_ac(ekran)
		await _git("oyun")
		var kose: Rect2 = piksel(dugme("KABUK_DURAKLAT"))
		for parca: Node in kabuk.oyun.find_children("*", "Control", false):  # süsler basılmaz
			var kutu: Rect2 = piksel(parca as Control)
			assert_false(kose.intersects(kutu), "%s: %s" % [ekran, parca.name])
		kapat()


func test_tek_dilli_ve_titresimsiz_oyunda_o_satirlar_yoktur() -> void:
	for eksik: bool in [false, true]:
		if eksik:
			Ayarlar.diller = ["en"]
			ProjectSettings.set_setting("oyun/parcalar", PackedStringArray())
		ac(ACILIS, KUCUK)
		await _git("ayarlar")
		for anahtar: String in ["KABUK_DIL", "KABUK_TITRESIM"]:
			assert_eq(dugme(anahtar) == null, eksik, anahtar)
		assert_not_null(dugme("KABUK_SES"))
		kapat()


func test_ekran_donunce_kabuk_yeniden_dizilir() -> void:
	ac(ACILIS, KUCUK)
	await wait_process_frames(2)
	var dikeyde: Rect2 = piksel(dugme("KABUK_DURAKLAT"))
	assert_almost_eq(dikeyde.position, Vector2(304, 8), Vector2.ONE, "sağ üst: 360 - 48 - 8")
	get_window().size = YATAY
	await wait_process_frames(3)
	var yatayda: Rect2 = piksel(dugme("KABUK_DURAKLAT"))
	assert_almost_eq(yatayda.position, Vector2(8, 8), Vector2.ONE, "sol üst")
	assert_almost_eq(yatayda.size, Vector2(48, 48), Vector2.ONE)


## Yalnız kabuk değil, oyunun kendi metinleri de her dilinde sığar.
func test_oyunun_yazilari_her_dilinde_sigar() -> void:
	Ayarlar.diller = oyunun_dilleri
	for ekran: Vector2i in EKRANLAR:
		await _oyunun_yazilari_sigar(ekran)


func _oyunun_yazilari_sigar(ekran: Vector2i) -> void:
	_ekranla_ac(ekran)
	var ana: Ana = kabuk.oyun
	for bitti: bool in [false, true]:
		ana.tur.puan = 9999
		ana.tur.hamle = 0 if bitti else 20
		for dil: String in Ayarlar.diller:
			while kabuk.ayarlar.dil != dil:
				kabuk._on_ayar_secildi("dil")
			ana.ayar_degisti(kabuk.ayarlar)
			await wait_process_frames(2)
			_yazilar_sigar(ana, "%s %s" % [ekran, dil])
	kapat()


## Yazı taşıyan her parça: metni kutusuna, kutusu ekranın güvenli alanına.
func _yazilar_sigar(kok: Control, nerede: String) -> void:
	var sayi: int = 0
	for aday: Node in kok.find_children("*", "Control"):
		var parca: Control = aday
		if not (parca is Label or parca is Button) or not parca.is_visible_in_tree():
			continue
		sayi += 1
		var ad: String = "%s %s '%s'" % [nerede, parca.name, parca.get("text")]
		var gereken: Vector2 = parca.get_combined_minimum_size()
		assert_true(
			parca.size.x >= gereken.x - 0.5 and parca.size.y >= gereken.y - 0.5, ad + " taşıyor"
		)
		assert_true(_guvenli.grow(1).encloses(piksel(parca)), ad + " ekran dışında")
	assert_gt(sayi, 0, nerede)


func test_uzun_ceviride_hicbir_yazi_tasmaz() -> void:
	Ayarlar.diller = oyunun_dilleri
	_sahte_ceviri(true)
	for anahtar: String in KabukMetinleri.TABLO:
		var metin: String = KabukMetinleri.TABLO[anahtar][TranslationServer.get_locale()]
		assert_gte(tr(anahtar).length(), metin.length() * 1.4, "sahte çeviri: " + anahtar)
	for ekran: Vector2i in [Vector2i(320, 568), Vector2i(360, 640)]:
		_ekranla_ac(ekran)
		for dil: String in Ayarlar.diller:
			while kabuk.ayarlar.dil != dil:
				kabuk._on_ayar_secildi("dil")
			for ad: String in YOLLAR:
				await _git(ad)
				for parca: Control in _gorunenler():
					_sigar(parca, "uzun %s %s %s" % [ekran, dil, ad])
		kapat()
		await _oyunun_yazilari_sigar(ekran)
