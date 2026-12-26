extends GutTest
## Düzen iki yönde de ekrana sığar, parçalar üst üste binmez, düğme parmağa yeter.

const DIKEY: Array[Vector2] = [Vector2(390, 844), Vector2(360, 640), Vector2(820, 1180)]
const YATAY: Array[Vector2] = [Vector2(1500, 844), Vector2(1280, 720), Vector2(844, 390)]


func _sigar(ekran: Vector2) -> void:
	var duzen: Yerlesim = Yerlesim.sec(ekran)
	var kutular: Array[Rect2] = [duzen.baslik, duzen.tahta, duzen.dugme]
	for kutu: Rect2 in kutular:
		assert_true(Rect2(Vector2.ZERO, ekran).encloses(kutu), "%s dışında %s" % [ekran, kutu])
	assert_false(duzen.baslik.intersects(duzen.tahta), str(ekran))
	assert_false(duzen.tahta.intersects(duzen.dugme), str(ekran))
	assert_false(duzen.dugme.intersects(duzen.baslik), str(ekran))
	assert_gt(minf(duzen.dugme.size.x, duzen.dugme.size.y), 47.9)


func test_telefon_ve_bilgisayar_kutulari() -> void:
	var telefon: Yerlesim = Yerlesim.sec(Vector2(390, 844))
	assert_eq(telefon.baslik, Rect2(16, 147, 358, 96))
	assert_eq(telefon.tahta, Rect2(16, 259, 358, 358))
	assert_eq(telefon.dugme, Rect2(16, 633, 358, 64))
	var bilgisayar: Yerlesim = Yerlesim.sec(Vector2(1280, 720))
	assert_eq(bilgisayar.baslik, Rect2(128, 16, 320, 96))
	assert_eq(bilgisayar.tahta, Rect2(464, 16, 688, 688))
	assert_eq(bilgisayar.dugme, Rect2(128, 640, 320, 64))


func test_dikey_duzen_ust_uste_dizilir() -> void:
	for ekran: Vector2 in DIKEY:
		assert_true(Yerlesim.sec(ekran).dikey)
		assert_lt(Yerlesim.sec(ekran).tahta.end.y, Yerlesim.sec(ekran).dugme.position.y)
		_sigar(ekran)


func test_yatay_duzen_yan_yana_dizilir() -> void:
	for ekran: Vector2 in YATAY:
		assert_false(Yerlesim.sec(ekran).dikey)
		assert_lt(Yerlesim.sec(ekran).dugme.end.x, Yerlesim.sec(ekran).tahta.position.x)
		_sigar(ekran)
