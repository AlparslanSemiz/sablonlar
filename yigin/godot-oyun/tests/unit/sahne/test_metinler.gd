extends GutTest
## Her anahtar her dilde vardır, boş değildir ve aynı yer tutucuları taşır.


func _tablolar() -> Array[Dictionary]:
	return [KabukMetinleri.TABLO, Metinler.TABLO]


func test_her_anahtar_her_dilde_dolu_ve_yer_tutuculari_ayni() -> void:
	var tutucu: RegEx = RegEx.create_from_string("%[ds]")
	for tablo: Dictionary in _tablolar():
		for anahtar: String in tablo:
			var diller: Dictionary = tablo[anahtar]
			assert_eq(diller.keys().size(), Ayarlar.DILLER.size(), anahtar)
			var ilk: int = -1
			for dil: String in Ayarlar.DILLER:
				var metin: String = diller.get(dil, "")
				assert_ne(metin, "", "%s %s" % [anahtar, dil])
				var adet: int = tutucu.search_all(metin).size()
				assert_eq(adet, adet if ilk < 0 else ilk, anahtar)
				ilk = adet


func test_her_dilin_kendi_adi_var() -> void:
	for dil: String in Ayarlar.DILLER:
		assert_has(KabukMetinleri.DIL_ADI, dil)


func test_iki_kez_eklenen_tablo_ayni_kalir() -> void:
	var ilk: String = TranslationServer.get_locale()
	TranslationServer.set_locale("tr")
	Ceviri.ekle(KabukMetinleri.TABLO)
	Ceviri.ekle(Metinler.TABLO)
	assert_eq(tr("KABUK_OYNA"), "Oyna")
	assert_eq(tr("YENI_TUR"), "Yeni tur")
	TranslationServer.set_locale("en")
	assert_eq(tr("KABUK_OYNA"), "Play")
	TranslationServer.set_locale(ilk)
