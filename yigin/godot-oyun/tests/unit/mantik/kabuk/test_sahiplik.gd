extends GutTest

var _sahiplik: Sahiplik


func before_each() -> void:
	_sahiplik = Sahiplik.new()


func test_ayni_islem_ikinci_kez_urun_vermez() -> void:
	assert_false(_sahiplik.sahip_mi("reklamsiz"))
	assert_true(_sahiplik.isle("reklamsiz", "i1"))
	assert_false(_sahiplik.isle("reklamsiz", "i1"))
	assert_false(_sahiplik.isle("jeton", "i1"), "başka ürün adıyla da")
	assert_true(_sahiplik.sahip_mi("reklamsiz"))
	assert_false(_sahiplik.sahip_mi("jeton"))
	assert_true(_sahiplik.isle("reklamsiz", "i2"), "yeni işlem yeni üründür")


func test_kimliksiz_islem_sayilmaz() -> void:
	assert_false(_sahiplik.isle("jeton", ""))
	assert_false(_sahiplik.islendi_mi(""))
	assert_false(_sahiplik.sahip_mi("jeton"))


func test_geri_alinan_islem_yeniden_gelebilir() -> void:
	_sahiplik.isle("jeton", "i1")
	_sahiplik.geri_al("i1")
	assert_false(_sahiplik.sahip_mi("jeton"))
	assert_true(_sahiplik.isle("jeton", "i1"))


func test_kayittan_ayni_sahiplik_gelir() -> void:
	_sahiplik.isle("reklamsiz", "i1")
	var geri: Sahiplik = Sahiplik.new()
	geri.yukle(_sahiplik.sozluk())
	assert_true(geri.sahip_mi("reklamsiz"))
	assert_true(geri.islendi_mi("i1"))
	geri.isle("jeton", "i2")
	assert_eq(_sahiplik.sozluk(), {"islemler": {"i1": "reklamsiz"}}, "kopya ayrıdır")


func test_bozuk_kayit_satiri_atlanir() -> void:
	for bozuk: Dictionary in [{}, {"islemler": 3}, {"islemler": []}]:
		_sahiplik.yukle(bozuk)
	assert_eq(_sahiplik.sozluk(), {"islemler": {}})
	_sahiplik.yukle({"islemler": {3: "a", "i1": 4, "i2": "jeton"}})
	assert_eq(_sahiplik.sozluk(), {"islemler": {"i2": "jeton"}})
