extends GutTest
## Canlandırmalar sıraya girer, `bitir` hepsini yerine götürür, az harekette hiç beklenmez.

var _parca: Node2D
var _hareket: HareketSirasi


func before_each() -> void:
	Ayarlar.gecerli = Ayarlar.new("")
	_parca = add_child_autofree(Node2D.new())
	_hareket = HareketSirasi.new(_parca)


func after_all() -> void:
	Ayarlar.gecerli = Ayarlar.new("")


func _yurut(ozellik: String, sure: float) -> void:
	var gecis: Tween = _hareket.ac()
	var an: float = _hareket.gecikme()
	gecis.tween_property(_parca, ozellik, 10.0, sure).set_delay(an)
	_hareket.kapat(an + sure)


func test_ikinci_hareket_ilkinin_ardindan_baslar() -> void:
	assert_eq(_hareket.gecikme(), 0.0)
	assert_false(_hareket.mesgul())
	_yurut("position:x", 0.2)
	assert_almost_eq(_hareket.gecikme(), 0.2, 0.05)
	_yurut("position:y", 0.2)
	assert_true(_hareket.mesgul())
	assert_almost_eq(_hareket.gecikme(), 0.4, 0.05)
	await wait_until(func() -> bool: return _parca.position.x == 10.0, 5.0)
	assert_lt(_parca.position.y, 10.0, "ikincisi daha sürüyor")
	await wait_until(func() -> bool: return not _hareket.mesgul(), 5.0)
	await wait_seconds(0.05)
	assert_eq(_parca.position, Vector2(10, 10))


func test_bitir_hepsini_sonuna_goturur() -> void:
	_yurut("position:x", 5.0)
	_yurut("position:y", 5.0)
	_hareket.bitir()
	assert_eq(_parca.position, Vector2(10, 10))
	assert_false(_hareket.mesgul())
	assert_eq(_hareket.gecikme(), 0.0)


func test_az_harekette_beklenmez() -> void:
	Ayarlar.gecerli.az_hareket = true
	_yurut("position:x", 5.0)
	assert_eq(_parca.position.x, 10.0)
	assert_false(_hareket.mesgul())
