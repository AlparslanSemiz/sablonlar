extends GutTest

var _tane: Tane


func before_each() -> void:
	_tane = Tane.new()
	_tane.yer = Vector2(100, 100)
	_tane.hiz = Vector2(10, -20)
	_tane.agirlik = 40.0
	_tane.donus = 2.0
	_tane.omur = 2.0


func test_hizi_ve_agirligiyla_savrulur() -> void:
	assert_true(_tane.ilerle(0.5))
	assert_eq(_tane.hiz, Vector2(10, 0), "-20 + 40 x 0,5")
	assert_eq(_tane.yer, Vector2(105, 100))
	assert_eq(_tane.aci, 1.0)
	assert_true(_tane.ilerle(0.5))
	assert_eq(_tane.yer, Vector2(110, 110))


func test_omru_bitince_biter() -> void:
	assert_true(_tane.ilerle(1.9))
	assert_false(_tane.ilerle(0.1))


func test_gecikme_bitene_dek_gorunmez_ve_durur() -> void:
	_tane.yas = -0.5
	assert_true(_tane.ilerle(0.5))
	assert_false(_tane.gorunur())
	assert_eq(_tane.yer, Vector2(100, 100))
	assert_eq(_tane.aci, 0.0)
	_tane.ilerle(0.05)
	assert_true(_tane.gorunur())
	assert_eq(_tane.aci, 0.1, "ilk görünür karede yola çıkar")


func test_son_ucte_birde_solar() -> void:
	_tane.omur = 3.0
	_tane.yas = 1.5
	assert_eq(_tane.saydamlik(), 1.0)
	_tane.yas = 2.5
	assert_almost_eq(_tane.saydamlik(), 0.5, 0.0001)
	_tane.yas = 4.0
	assert_eq(_tane.saydamlik(), 0.0)


func test_varisi_olan_tane_kavisle_oraya_varir() -> void:
	_tane.varis = Vector2(300, 100)
	assert_true(_tane.ilerle(1.0))
	# Yolun yarısında: 200 x 0,25 = 50 ilerler; kavis hız x 2 sn x 0,5 x 0,5 = (5, -10).
	assert_eq(_tane.yer, Vector2(155, 90))
	assert_false(_tane.ilerle(1.5), "ömrü aşan kare de varışta biter")
	assert_eq(_tane.yer, Vector2(300, 100))
