extends GutTest
## Sahne geçişi: ortada bir kez çağırır, sonra ekranı bırakır; az harekette altıgen yoktur.

var _gecis: Gecis
var _cagri: int = 0


func before_each() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")
	_cagri = 0
	_gecis = add_child_autofree(Gecis.new(Color.BLACK))


func after_all() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")


func _ortada() -> void:
	_cagri += 1
	assert_true(_gecis._ortu.visible)


func test_ortada_bir_kez_cagirir_ve_acilir() -> void:
	assert_false(_gecis._ortu.visible)
	_gecis.gec(_ortada)
	_gecis.gec(_ortada)  # çift dokunuş
	assert_not_null(_gecis._ortu.material)
	assert_eq(_gecis._ortu.mouse_filter, Control.MOUSE_FILTER_STOP, "örtülüyken dokunma geçmez")
	assert_eq(_cagri, 0, "önce örter")
	await wait_seconds(Gecis.SURE * 2.0 + 0.1)
	assert_eq(_cagri, 1)
	assert_false(_gecis._ortu.visible)
	_gecis.gec(_ortada)
	assert_true(_gecis._ortu.visible, "bitince yeniden kullanılır")


func test_acik_ilerleme_ekranla_buyur() -> void:
	assert_almost_eq(Gecis.acik(Vector2(6, 13)), 3.35, 0.001)
	assert_almost_eq(Gecis.acik(Vector2(20, 12)), 4.65, 0.001)


func test_az_harekette_altigen_yerine_solar() -> void:
	Ayarlar.gecerli.az_hareket = true
	_gecis.gec(_ortada)
	assert_null(_gecis._ortu.material)
	assert_eq(_gecis._ortu.modulate.a, 0.0)
	await wait_seconds(Gecis.SURE)
	assert_gt(_gecis._ortu.modulate.a, 0.5)
	await wait_seconds(Gecis.SURE + 0.1)
	assert_eq(_cagri, 1)
	assert_false(_gecis._ortu.visible)
