extends GutTest

var _sarsinti: Sarsinti


func before_each() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")
	_sarsinti = Sarsinti.new()


func after_all() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")


func test_vurulmadan_oynamaz() -> void:
	assert_eq(_sarsinti.ilerle(0.1), Vector2.ZERO)


func test_yarim_vurus_karesi_kadar_oynatir() -> void:
	_sarsinti.ilerle(0.5)
	_sarsinti.sars(0.55)
	var kayma: Vector2 = _sarsinti.ilerle(1.0 / 60.0)
	# Güç 0,55 - 3/60 = 0,5; karesi 0,25. Saat 31/60: sin(46,5) ve cos(36,1667).
	assert_almost_eq(kayma.x, 9.0 * 0.25 * 0.58420, 0.001)
	assert_almost_eq(kayma.y, 7.0 * 0.25 * 0.03834, 0.001)


func test_ust_uste_vuruslar_toplanir_ama_birden_buyumez() -> void:
	_sarsinti.sars(0.3)
	_sarsinti.sars(0.4)
	assert_almost_eq(_sarsinti.ilerle(0.0).y, 7.0 * 0.49, 0.001)
	_sarsinti.sars(5.0)
	assert_almost_eq(_sarsinti.ilerle(0.0).y, 7.0, 0.001)


func test_ucte_bir_saniyede_soner_ve_eksiye_dusmez() -> void:
	_sarsinti.sars(1.0)
	assert_ne(_sarsinti.ilerle(0.3), Vector2.ZERO)
	assert_eq(_sarsinti.ilerle(0.2), Vector2.ZERO)
	_sarsinti.sars(1.0)
	assert_ne(_sarsinti.ilerle(0.0), Vector2.ZERO, "eksi birikseydi vuruş yutulurdu")


func test_az_harekette_oynamaz() -> void:
	Ayarlar.gecerli.az_hareket = true
	_sarsinti.sars(1.0)
	assert_eq(_sarsinti.ilerle(0.01), Vector2.ZERO)
