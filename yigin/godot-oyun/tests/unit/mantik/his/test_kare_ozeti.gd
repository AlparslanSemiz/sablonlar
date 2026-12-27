extends GutTest


func test_bos_ozet_sifirdir() -> void:
	var ozet: KareOzeti = KareOzeti.new()
	assert_eq([ozet.adet(), ozet.ortalama(), ozet.kotu(), ozet.en_uzun()], [0, 0.0, 0.0, 0.0])


func test_iki_yuz_karenin_en_kotu_ikisi_ayrilir() -> void:
	var ozet: KareOzeti = KareOzeti.new()
	ozet.ekle(40.0)
	for kare: int in 198:
		ozet.ekle(10.0)
	ozet.ekle(20.0)
	assert_eq(ozet.adet(), 200)
	assert_almost_eq(ozet.ortalama(), 10.2, 0.0001, "(1980 + 40 + 20) / 200")
	assert_eq(ozet.kotu(), 30.0)
	assert_eq(ozet.en_uzun(), 40.0)
	assert_eq(ozet.metin(), "orta=10.20ms kotu1=30.00ms enuzun=40.00ms kare=200 an=[]")


func test_en_uzun_karede_ne_oldugu_yazilir() -> void:
	var ozet: KareOzeti = KareOzeti.new()
	ozet.ekle(3.0, "a")
	ozet.ekle(9.0, "b")
	ozet.ekle(9.0, "c")
	ozet.ekle(4.0, "d")
	assert_eq(ozet.metin(), "orta=6.25ms kotu1=9.00ms enuzun=9.00ms kare=4 an=[b]")


func test_yuzde_bir_yukari_yuvarlanir() -> void:
	var ozet: KareOzeti = KareOzeti.new()
	for kare: int in 2000:
		ozet.ekle(0.0)
	ozet.ekle(42.0)
	assert_eq(ozet.kotu(), 2.0, "2001 karenin en uzun 21'i")


func test_az_karede_kotu_en_uzundur() -> void:
	var ozet: KareOzeti = KareOzeti.new()
	for ms: float in [5.0, 9.0, 1.0]:
		ozet.ekle(ms)
	assert_eq(ozet.kotu(), 9.0)
	assert_eq(ozet.ortalama(), 5.0)
