extends GutTest
## Ayarların ilk değeri, kayıttan gelişi ve değişmesi.

var _oyunun_dilleri: PackedStringArray = Ayarlar.diller


func before_each() -> void:
	Ayarlar.diller = ["en", "tr"]


func after_all() -> void:
	Ayarlar.diller = _oyunun_dilleri


func test_ilk_deger_cihazdan_gelir() -> void:
	var ayarlar: Ayarlar = Ayarlar.new("tr")
	var beklenen: Dictionary = {
		"ses": true, "muzik": true, "titresim": true, "az_hareket": false, "dil": "tr"
	}
	assert_eq(ayarlar.sozluk(), beklenen)
	assert_eq(Ayarlar.new("en").dil, "en")
	assert_eq(Ayarlar.new("de").dil, "en", "olmayan dilde İngilizce")
	assert_true(Ayarlar.new("tr", true).az_hareket)


func test_kayit_ayni_ayarlari_geri_getirir() -> void:
	var ayarlar: Ayarlar = Ayarlar.new("tr")
	for ad: String in ["ses", "titresim", "az_hareket", "dil"]:
		ayarlar.degistir(ad)
	var beklenen: Dictionary = {
		"ses": false, "muzik": true, "titresim": false, "az_hareket": true, "dil": "en"
	}
	assert_eq(ayarlar.sozluk(), beklenen)
	var geri: Ayarlar = Ayarlar.new("tr")
	geri.yukle(ayarlar.sozluk())
	assert_eq(geri.sozluk(), beklenen)


func test_diller_oyunun_listesidir_ilki_ontanimdir() -> void:
	Ayarlar.diller = ["tr", "de"]
	assert_eq(Ayarlar.new("en").dil, "tr")
	assert_eq(Ayarlar.new("de").dil, "de")


func test_bozuk_deger_ontanimi_bozmaz() -> void:
	var ayarlar: Ayarlar = Ayarlar.new("tr")
	var ilk: Dictionary = ayarlar.sozluk()
	ayarlar.yukle({"ses": 0, "muzik": "false", "az_hareket": null, "dil": "xx", "yabanci": true})
	assert_eq(ayarlar.sozluk(), ilk)
	ayarlar.yukle({"dil": 3})
	assert_eq(ayarlar.dil, "tr")
	ayarlar.yukle({"muzik": false})
	assert_false(ayarlar.muzik, "eksik kayıtta yalnız yazılı olan değişir")
	assert_true(ayarlar.ses)


func test_degistir_cevirir_ve_dilde_basa_doner() -> void:
	var ayarlar: Ayarlar = Ayarlar.new("en")
	ayarlar.degistir("dil")
	assert_eq(ayarlar.dil, "tr")
	ayarlar.degistir("dil")
	assert_eq(ayarlar.dil, "en")
	ayarlar.degistir("muzik")
	assert_false(ayarlar.muzik)
	ayarlar.degistir("muzik")
	assert_true(ayarlar.muzik)
	var once: Dictionary = ayarlar.sozluk()
	ayarlar.degistir("yabanci")
	assert_eq(ayarlar.sozluk(), once)
