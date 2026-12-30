extends GutTest
## Ekran yığını: hangi istek nereden geçerli, geri hareketi nereye götürür.

const MENU: KabukAkisi.Ekran = KabukAkisi.Ekran.MENU
const OYUN: KabukAkisi.Ekran = KabukAkisi.Ekran.OYUN
const DURAKLAT: KabukAkisi.Ekran = KabukAkisi.Ekran.DURAKLAT
const AYARLAR: KabukAkisi.Ekran = KabukAkisi.Ekran.AYARLAR
const ONAY: KabukAkisi.Ekran = KabukAkisi.Ekran.ONAY
const SORUN: KabukAkisi.Ekran = KabukAkisi.Ekran.SORUN
const GUNLUK: KabukAkisi.Ekran = KabukAkisi.Ekran.GUNLUK
const TESEKKUR: KabukAkisi.Ekran = KabukAkisi.Ekran.TESEKKUR


## Ekrana gerçek yoldan varan akış.
func _ekranda(ekran: KabukAkisi.Ekran) -> KabukAkisi:
	var akis: KabukAkisi = KabukAkisi.new(ekran not in [MENU, GUNLUK])
	if ekran in [DURAKLAT, AYARLAR, ONAY, SORUN, TESEKKUR]:
		akis.duraklat()
	if ekran in [AYARLAR, SORUN, TESEKKUR]:
		akis.ayarlar()
	if ekran == SORUN:
		akis.sorun()
	if ekran == TESEKKUR:
		akis.tesekkur()
	if ekran == GUNLUK:
		akis.gunluk()
	if ekran == ONAY:
		akis.onay_iste()
	assert_eq(akis.ustte(), ekran)
	return akis


func test_ilk_acilis_oyunla_sonraki_menuyle_baslar() -> void:
	assert_eq(KabukAkisi.new(true).ustte(), OYUN)
	assert_eq(KabukAkisi.new(false).ustte(), MENU)


func test_istek_yalniz_yerinden_gecerli() -> void:
	var gecisler: Dictionary[String, Dictionary] = {
		"oyna": {MENU: OYUN},
		"duraklat": {OYUN: DURAKLAT},
		"devam": {DURAKLAT: OYUN},
		"menuye": {DURAKLAT: MENU},
		"onay_iste": {DURAKLAT: ONAY},
		"onayla": {ONAY: OYUN},
		"ayarlar": {MENU: AYARLAR, DURAKLAT: AYARLAR},
		"sorun": {AYARLAR: SORUN},
		"tesekkur": {AYARLAR: TESEKKUR},
		"gunluk": {MENU: GUNLUK},
		"gunluk_oyna": {GUNLUK: OYUN},
	}
	for istek: String in gecisler:
		for ekran: KabukAkisi.Ekran in KabukAkisi.Ekran.values():
			var akis: KabukAkisi = _ekranda(ekran)
			var gecerli: bool = ekran in gecisler[istek]
			var ileti: String = "%s, ekran %d" % [istek, ekran]
			var oldu: bool = akis.call(istek)
			var varis: int = gecisler[istek].get(ekran, ekran)
			assert_eq(oldu, gecerli, ileti)
			assert_eq(akis.ustte(), varis, ileti)


func test_geri_oyunda_duraklatir_panelde_bir_geri_gider_menude_cikar() -> void:
	var akis: KabukAkisi = _ekranda(OYUN)
	assert_true(akis.geri())
	assert_eq(akis.ustte(), DURAKLAT)
	for panel: KabukAkisi.Ekran in [AYARLAR, ONAY]:
		akis = _ekranda(panel)
		assert_true(akis.geri())
		assert_eq(akis.ustte(), DURAKLAT)
		assert_true(akis.geri())
		assert_eq(akis.ustte(), OYUN)
	akis = _ekranda(SORUN)
	assert_true(akis.geri())
	assert_eq(akis.ustte(), AYARLAR)
	akis = _ekranda(TESEKKUR)
	assert_true(akis.geri())
	assert_eq(akis.ustte(), AYARLAR)
	akis = _ekranda(GUNLUK)
	assert_true(akis.menude())
	assert_true(akis.geri())
	assert_eq(akis.ustte(), MENU)
	akis.ayarlar()
	assert_true(akis.geri())
	assert_eq(akis.ustte(), MENU)
	assert_false(akis.geri(), "ana menüde çıkılır")
	assert_eq(akis.ustte(), MENU)


func test_menuden_acilan_ayarlar_menude_sayilir() -> void:
	var akis: KabukAkisi = _ekranda(MENU)
	akis.ayarlar()
	assert_true(akis.menude())
	assert_false(akis.oynaniyor())
	assert_false(_ekranda(AYARLAR).menude(), "duraklatmadan açıldı")
	assert_true(_ekranda(OYUN).oynaniyor())
	assert_false(_ekranda(OYUN).menude())
	assert_false(_ekranda(DURAKLAT).oynaniyor())
