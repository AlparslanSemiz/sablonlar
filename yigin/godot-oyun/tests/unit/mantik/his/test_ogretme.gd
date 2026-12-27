extends GutTest
## Öğretme adımı yalnız kendi olayıyla geçilir; kayıttan gelen sıra dışarı taşmaz.

const ADIMLAR: Array[Dictionary] = [
	{"ipucu": &"dokun", "olay": &"patladi"}, {"ipucu": &"surukle", "olay": &"tasindi"}
]


func test_adim_yalniz_bekledigi_olayla_gecer() -> void:
	var ogretme: Ogretme = Ogretme.new(ADIMLAR, 0)
	assert_eq(ogretme.ipucu(), &"dokun")
	ogretme.oldu(&"tasindi")
	assert_eq(ogretme.sira, 0)
	ogretme.oldu(&"patladi")
	assert_eq(ogretme.ipucu(), &"surukle")
	assert_false(ogretme.bitti_mi())
	ogretme.oldu(&"tasindi")
	assert_true(ogretme.bitti_mi())
	assert_eq(ogretme.ipucu(), &"")
	ogretme.oldu(&"tasindi")
	assert_eq(ogretme.sira, 2)


func test_kayittan_surer_ve_sinirda_kalir() -> void:
	assert_eq(Ogretme.new(ADIMLAR, 1).ipucu(), &"surukle")
	assert_eq(Ogretme.new(ADIMLAR, -4).sira, 0)
	assert_true(Ogretme.new(ADIMLAR, 9).bitti_mi())
	assert_eq(Ogretme.new(ADIMLAR, 9).sira, 2)


func test_bitir_kalanini_atlar() -> void:
	var ogretme: Ogretme = Ogretme.new(ADIMLAR, 0)
	ogretme.bitir()
	assert_true(ogretme.bitti_mi())
	assert_eq(ogretme.sira, 2)
