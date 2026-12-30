extends GutTest
## Birim ve kutular elle hesaplanmıştır.


func test_birim_en_az_bir_dp_buyuk_ekranda_daha_buyuk() -> void:
	assert_eq(KabukOlcek.birim(Vector2(360, 640), 1.0), 1.0, "küçük telefonda 1 dp")
	assert_eq(KabukOlcek.birim(Vector2(640, 360), 1.0), 1.0, "yatayda aynı")
	assert_almost_eq(KabukOlcek.birim(Vector2(1080, 2400), 2.625), 2.7692, 0.001, "1080 / 390")
	assert_almost_eq(KabukOlcek.birim(Vector2(1280, 720), 1.0), 1.5166, 0.001, "1280 / 844")


func test_yakinlastirilmis_ekranda_320x568_birim_yer_kalir() -> void:
	assert_almost_eq(KabukOlcek.birim(Vector2(1080, 2400), 4.0), 3.375, 0.001, "1080 / 320")
	assert_almost_eq(KabukOlcek.birim(Vector2(1000, 1136), 4.0), 2.0, 0.001, "1136 / 568")


func test_alan_centigi_birime_cevirir_pencere_disini_atar() -> void:
	var pencere: Vector2 = Vector2(720, 1280)
	assert_eq(KabukOlcek.alan(pencere, Rect2(), 2.0), Rect2(0, 0, 360, 640))
	assert_eq(KabukOlcek.alan(pencere, Rect2(0, 80, 720, 1100), 2.0), Rect2(0, 40, 360, 550))
	assert_eq(KabukOlcek.alan(pencere, Rect2(100, 80, 900, 1500), 2.0), Rect2(50, 40, 310, 600))


func test_duraklat_dikeyde_sag_yatayda_sol_ust_kosede() -> void:
	var dikey: Rect2 = KabukOlcek.duraklat_kutusu(Rect2(0, 40, 360, 550), true)
	assert_eq(dikey, Rect2(304, 48, 48, 48))
	var yatay: Rect2 = KabukOlcek.duraklat_kutusu(Rect2(47, 0, 546, 339), false)
	assert_eq(yatay, Rect2(55, 8, 48, 48))
