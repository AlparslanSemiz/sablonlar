extends GutTest


## Beş sesli dizi: do re mi sol la, sonra bir sekizli yukarısı.
func test_basamaklar_bes_sesli_dizide_yukselir() -> void:
	assert_eq(Ezgi.perde(0), 1.0)
	assert_almost_eq(Ezgi.perde(1), 1.12246, 0.0001, "iki yarım ses")
	assert_almost_eq(Ezgi.perde(3), 1.49831, 0.0001, "yedi yarım ses")
	assert_almost_eq(Ezgi.perde(4), 1.68179, 0.0001, "dokuz yarım ses")
	assert_eq(Ezgi.perde(5), 2.0)
	assert_eq(Ezgi.perde(10), 4.0)


func test_iki_ucta_da_durur() -> void:
	assert_eq(Ezgi.perde(-3), 1.0)
	assert_almost_eq(Ezgi.perde(12), 5.03968, 0.0001, "iki sekizli ve dört yarım ses")
	assert_eq(Ezgi.perde(99), Ezgi.perde(12))
