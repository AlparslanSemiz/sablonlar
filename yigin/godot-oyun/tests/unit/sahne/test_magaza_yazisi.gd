extends GutTest
## Mağaza karesinin yazısı her boyda sığar ve dengeli bölünür; oyunun mağaza anları açılabilir.

const ANA: PackedScene = preload("res://src/ana/ana.tscn")
const BANT: Rect2 = Rect2(0, 0, 1080, 330)

var _yazi: MagazaYazisi


func before_each() -> void:
	_yazi = MagazaYazisi.new(KabukPaleti.new())
	add_child_autofree(_yazi)


func test_bolunme_adaylari() -> void:
	assert_eq(MagazaYazisi.satirlamalar("a b c"), PackedStringArray(["a b c", "a\nb c", "a b\nc"]))
	assert_eq(MagazaYazisi.satirlamalar("a b\nc").size(), 1, "satırı oyun seçmişse bölünmez")


func test_oyun_basligin_bicimini_verir() -> void:
	var palet: KabukPaleti = KabukPaleti.new()
	palet.store_title = LabelSettings.new()
	palet.store_title.font_color = Color.YELLOW
	palet.store_title.outline_size = 30
	var yazi: MagazaYazisi = MagazaYazisi.new(palet)
	add_child_autofree(yazi)
	assert_eq(yazi._yazi.get_theme_color("font_color"), Color.YELLOW)
	assert_eq(yazi._yazi.get_theme_constant("outline_size"), 30)


func test_uzun_yazi_dengeli_iki_satir_olur() -> void:
	assert_true(_yazi.yaz("Find the biggest group", BANT))
	assert_eq(_yazi._yazi.text, "Find the\nbiggest group")
	assert_true(_yazi.yaz("Pop", BANT))
	assert_eq(_yazi._yazi.text, "Pop", "tek satır yeterken bölünmez")


func test_yazi_kutusundan_tasmaz_sigmayan_soylenir() -> void:
	assert_true(_yazi.yaz("Yirmi hamle, iyi kullan", BANT))
	var gereken: Vector2 = _yazi._yazi.get_combined_minimum_size()
	assert_lte(gereken.x, BANT.size.x)
	assert_lte(gereken.y, BANT.size.y)
	assert_false(_yazi.yaz("a".repeat(400), BANT))


## Kural değişince eskiyen bir an mağaza gününde değil burada kırılır.
func test_her_magaza_ani_acilir() -> void:
	var ana: Ana = ANA.instantiate()
	add_child_autofree(ana)
	for an: String in MagazaAnlari.HAMLELER:
		assert_true(await MagazaAnlari.hazirla(ana, an), an)
		assert_false(ana.tur.bitti_mi(), an)
		assert_true(MagazaAnlari.kapak_kutusu(ana).has_area())
	assert_false(await MagazaAnlari.hazirla(ana, "olmayan"))
