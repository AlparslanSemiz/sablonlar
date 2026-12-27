extends GutTest
## Ortak his parçaları: her biri ayara kendiliğinden uyar.

var _titresimler: Array[Vector2] = []


func before_each() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")
	_titresimler.clear()
	Titretici.yapan = func(ms: int, guc: float) -> void: _titresimler.append(Vector2(ms, guc))


func after_all() -> void:
	Ayarlar.gecerli = Ayarlar.new("en")
	Titretici.yapan = Titretici.parcadan()


func test_titresim_ayara_uyar() -> void:
	Titretici.vur(12, 0.5)
	assert_eq(_titresimler, [Vector2(12, 0.5)] as Array[Vector2])
	Ayarlar.gecerli.titresim = false
	Titretici.vur(12)
	assert_eq(_titresimler.size(), 1)


func test_kapali_titresim_parcasinda_sessizce_gecilir() -> void:
	Titretici.yapan = Callable()
	Titretici.vur(12)
	assert_eq(_titresimler.size(), 0)
	assert_eq(Titretici.parcadan().is_valid(), Parcalar.acik("titresim"))


func test_dugme_basilinca_coker_boyu_degismez() -> void:
	var dugme: OyunDugmesi = add_child_autofree(OyunDugmesi.new())
	dugme.text = "Aa"
	var palet: KabukPaleti = KabukPaleti.new()
	dugme.boya(palet)
	var duran: StyleBoxFlat = dugme.get_theme_stylebox("normal")
	var basik: StyleBoxFlat = dugme.get_theme_stylebox("pressed")
	assert_gt(duran.border_width_bottom, basik.border_width_bottom)
	assert_gt(basik.content_margin_top, duran.content_margin_top, "yazı iner")
	assert_eq(duran.get_minimum_size(), basik.get_minimum_size())
	assert_eq(duran.bg_color, palet.dugme)
	dugme.boya(palet, true)
	assert_eq((dugme.get_theme_stylebox("normal") as StyleBoxFlat).bg_color, palet.vurgu)
	dugme.toggle_mode = true
	dugme.boya(palet)
	assert_eq((dugme.get_theme_stylebox("pressed") as StyleBoxFlat).bg_color, palet.vurgu)


func test_dugme_birakilinca_ziplar_az_harekette_yalniz_coker() -> void:
	var dugme: OyunDugmesi = add_child_autofree(OyunDugmesi.new())
	dugme.boya(KabukPaleti.new())
	dugme.size = Vector2(100, 50)
	watch_signals(dugme._zipla)
	Ayarlar.gecerli.az_hareket = true
	dugme.pressed.emit()
	assert_signal_not_emitted(dugme._zipla, "started")
	Ayarlar.gecerli.az_hareket = false
	dugme.pressed.emit()
	assert_signal_emit_count(dugme._zipla, "started", 1)
	await wait_seconds(0.5)
	assert_eq(dugme.scale, Vector2.ONE)


func test_el_yolu_izler_az_harekette_varista_durur() -> void:
	var el: ElIpucu = add_child_autofree(ElIpucu.new())
	assert_false(el.visible)
	el.goster([Vector2(0, 0), Vector2(100, 0), Vector2(100, 100)])
	assert_true(el.visible)
	assert_eq(el.uc(), Vector2.ZERO)
	el._saat = ElIpucu.TUR * 0.45
	assert_almost_eq(el.uc(), Vector2(100, 0), Vector2.ONE, "yolun ortası köşedir")
	el._saat = ElIpucu.TUR * 0.9
	assert_almost_eq(el.uc(), Vector2(100, 100), Vector2.ONE)
	el._saat = 0.0
	Ayarlar.gecerli.az_hareket = true
	assert_eq(el.uc(), Vector2(100, 100))
	el.gizle()
	assert_false(el.visible)
	assert_false(el.is_processing())
