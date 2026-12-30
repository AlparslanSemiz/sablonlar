extends GutTest
## Her anahtar her dilde vardır, boş değildir ve aynı yer tutucuları taşır.

const TAKVIM: GDScript = preload("res://src/parcalar/gunluk/gunluk.gd")


## Kapalı parçanın metni de denetlenir: açıldığı gün eksik çıkmasın.
func _tablolar() -> Array[Dictionary]:
	return [KabukMetinleri.TABLO, Metinler.TABLO, TAKVIM.TABLO]


func test_her_anahtar_her_dilde_dolu_ve_yer_tutuculari_ayni() -> void:
	for tablo: Dictionary[String, Dictionary] in _tablolar():
		assert_eq("\n".join(CeviriDenetimi.hatalar(tablo, Ayarlar.diller)), "")


## Tabloda olmayan anahtar ekranda büyük harfli anahtar olarak görünür.
func test_kullanilan_her_anahtar_tabloda_var() -> void:
	var anahtarlar: Array = []
	for tablo: Dictionary in _tablolar():
		anahtarlar.append_array(tablo.keys())
	var kullanilan: int = 0
	for dosya: String in _kaynaklar("res://src"):
		for anahtar: String in CeviriDenetimi.kullanilanlar(FileAccess.get_file_as_string(dosya)):
			assert_has(anahtarlar, anahtar, dosya)
			kullanilan += 1
	assert_gt(kullanilan, 0)


func _kaynaklar(dizin: String) -> PackedStringArray:
	var sonuc: PackedStringArray = []
	for ad: String in DirAccess.get_files_at(dizin):
		if ad.get_extension() in ["gd", "tscn"]:
			sonuc.append(dizin.path_join(ad))
	for ad: String in DirAccess.get_directories_at(dizin):
		sonuc.append_array(_kaynaklar(dizin.path_join(ad)))
	return sonuc


func test_her_dilin_kendi_adi_var() -> void:
	for dil: String in Ayarlar.diller:
		assert_has(KabukMetinleri.DIL_ADI, dil)


func test_iki_kez_eklenen_tablo_ayni_kalir() -> void:
	var ilk: String = TranslationServer.get_locale()
	TranslationServer.set_locale("tr")
	Ceviri.ekle(KabukMetinleri.TABLO)
	Ceviri.ekle(Metinler.TABLO)
	assert_eq(tr("KABUK_OYNA"), "Oyna")
	var ad: String = Metinler.TABLO.keys()[0]
	var turkcesi: String = Metinler.TABLO[ad]["tr"]
	assert_eq(tr(ad), turkcesi)
	TranslationServer.set_locale("en")
	assert_eq(tr("KABUK_OYNA"), "Play")
	TranslationServer.set_locale(ilk)
