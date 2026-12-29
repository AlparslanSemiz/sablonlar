extends GutTest
## Beklenenler node'da web oyunlarının üreteci koşularak yazıldı.


func test_webdeki_uretecle_ayni_sayilar() -> void:
	var beklenen: Dictionary[int, Array] = {
		0: [0.26642920868471265, 0.0003297457005828619, 0.2232720274478197, 0.1462021479383111],
		1: [0.6270739405881613, 0.002735721180215478, 0.5274470399599522, 0.9810509674716741],
		4294967295: [0.8964226141106337, 0.189478256739676, 0.7156526781618595, 0.9440599093213677],
	}
	for tohum: int in beklenen:
		var zar: EsZar = EsZar.new(tohum)
		for sayi: float in beklenen[tohum]:
			assert_almost_eq(zar.sonraki(), sayi, 1e-12, "tohum %d" % tohum)


func test_tam_webdeki_asagi_yuvarlamadir() -> void:
	var zar: EsZar = EsZar.new(1)
	assert_eq([zar.tam(10), zar.tam(1000), zar.tam(4), zar.tam(100)], [6, 2, 2, 98])


func test_kaydedilen_halden_ayni_yerden_surer() -> void:
	var zar: EsZar = EsZar.new(7)
	zar.sonraki()
	var devam: EsZar = EsZar.new(zar.hal())
	assert_eq(devam.sonraki(), zar.sonraki())
	assert_ne(devam.sonraki(), EsZar.new(7).sonraki())
