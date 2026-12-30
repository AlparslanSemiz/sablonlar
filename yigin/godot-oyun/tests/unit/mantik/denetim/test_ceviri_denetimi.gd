extends GutTest
## Çeviri denetiminin kendisi: her bozuk tabloyu söyler, temiz tabloda susar.

const DILLER: PackedStringArray = ["en", "tr"]


func _hatalar(en: String, tr_metni: String) -> PackedStringArray:
	return CeviriDenetimi.hatalar({"KEY_A": {"en": en, "tr": tr_metni}}, DILLER)


func test_temiz_tabloda_hata_yok() -> void:
	assert_eq(_hatalar("Score %d of %s", "Puan %d, %s").size(), 0)
	assert_eq(_hatalar("100%", "%100").size(), 0, "yer tutucusuz metinde % serbest")
	assert_eq(_hatalar("%d%% done", "%d%% bitti").size(), 0)


func test_bos_ve_eksik_metin_soylenir() -> void:
	assert_eq(_hatalar("Play", " "), PackedStringArray(["KEY_A tr: boş ya da yok"]))
	var eksik: Dictionary[String, Dictionary] = {"KEY_A": {"en": "Play"}, "KEY_B": {}}
	assert_eq(
		CeviriDenetimi.hatalar(eksik, DILLER),
		PackedStringArray(
			["KEY_A tr: boş ya da yok", "KEY_B en: boş ya da yok", "KEY_B tr: boş ya da yok"]
		)
	)


func test_cevrilmemis_anahtar_soylenir() -> void:
	assert_eq(_hatalar("Play", "KEY_A"), PackedStringArray(["KEY_A tr: anahtarın kendisi"]))


func test_yer_tutucusu_farkli_metin_soylenir() -> void:
	for bozuk: String in ["Puan", "Puan %s", "Puan %d %d", "Puan {ad}", "Puan %.1f"]:
		var bulunan: PackedStringArray = _hatalar("Score %d", bozuk)
		assert_eq(bulunan.size(), 1, bozuk)
		assert_string_starts_with("".join(bulunan), "KEY_A tr: yer tutucuları farklı")
	assert_eq(_hatalar("%d of %s", "%s: %d").size(), 1, "sıra da önemli")


func test_bicimlenen_metinde_yalniz_yuzde_soylenir() -> void:
	assert_eq(_hatalar("%d, 50%", "%d, %%50").size(), 1)
	assert_true(CeviriDenetimi.yalniz_yuzde("%d puan %50"))
	assert_false(CeviriDenetimi.yalniz_yuzde("%50"))
	assert_false(CeviriDenetimi.yalniz_yuzde("%d puan %%50"))


func test_tutucular_sirayla_ve_bicimiyle() -> void:
	assert_eq(
		CeviriDenetimi.tutucular("%02d:%s {ad} %% %.1f"),
		PackedStringArray(["%02d", "%s", "{ad}", "%.1f"])
	)


func test_kullanilan_anahtarlar_betikten_ve_sahneden() -> void:
	var yorum: String = '	## `tr("ANAHTAR")`\n# tr("BASKA")\n'
	assert_eq(CeviriDenetimi.kullanilanlar(yorum).size(), 0, "yorum satırları")
	var betik: String = 'a = tr("PUAN") % 3 + tr("KALAN_HAMLE") + str("DEGIL")'
	assert_eq(CeviriDenetimi.kullanilanlar(betik), PackedStringArray(["PUAN", "KALAN_HAMLE"]))
	var sahne: String = '[node]\ntext = "YENI_TUR"\ntext = "Duz yazi"\n'
	assert_eq(CeviriDenetimi.kullanilanlar(sahne), PackedStringArray(["YENI_TUR"]))
