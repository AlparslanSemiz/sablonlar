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


func _havuz() -> SesHavuzu:
	var havuz: SesHavuzu = SesHavuzu.new()
	return add_child_autofree(havuz)


func test_ses_ses_yolundan_hafif_oynayarak_calar() -> void:
	if AudioServer.get_bus_index("Ses") < 0:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, "Ses")
	var havuz: SesHavuzu = _havuz()
	var ses: AudioStreamWAV = SesUretici.ton(400.0, 400.0, 0.5)
	var perdeler: Array[float] = []
	for sira: int in 6:
		var calar: AudioStreamPlayer = havuz.cal(ses, 2.0, 0.5)
		assert_true(calar.playing)
		assert_eq(calar.bus, &"Ses")
		assert_between(calar.pitch_scale, 1.92, 2.08)
		assert_between(calar.volume_linear, 0.449, 0.501)
		if calar.pitch_scale not in perdeler:
			perdeler.append(calar.pitch_scale)
	assert_gt(perdeler.size(), 1)
	assert_eq(havuz.cal_tam(ses, 1.5).pitch_scale, 1.5, "ezgi oynamaz")


func test_dolu_havuzda_en_eski_susar_yenisi_calar() -> void:
	var havuz: SesHavuzu = _havuz()
	var ses: AudioStreamWAV = SesUretici.ton(400.0, 400.0, 0.5)
	var ilk: AudioStreamPlayer = havuz.cal(ses)
	for sira: int in SesHavuzu.KANAL - 1:
		assert_ne(havuz.cal(ses), ilk)
	assert_eq(havuz.cal(ses), ilk)
	assert_eq(havuz.get_child_count(), SesHavuzu.KANAL)


func test_ses_kapaliyken_calmaz() -> void:
	Ayarlar.gecerli.ses = false
	assert_false(_havuz().cal(SesUretici.ton(400.0, 400.0, 0.1)).playing)


func test_uretilen_ses_duyulur_kirpilmaz_ve_sessiz_biter() -> void:
	var sesler: Array[AudioStreamWAV] = [
		SesUretici.ton(400.0, 800.0, 0.2),
		SesUretici.akor([400.0, 500.0], 0.2),
		SesUretici.hisirti(0.2, 0.3),
	]
	for ses: AudioStreamWAV in sesler:
		assert_almost_eq(ses.get_length(), 0.2, 0.001)
		var tepe: int = 0
		for yer: int in range(0, ses.data.size(), 2):
			tepe = maxi(tepe, absi(ses.data.decode_s16(yer)))
		assert_between(tepe, 6000, 31999)
		assert_lt(absi(ses.data.decode_s16(ses.data.size() - 2)), 50)
	assert_eq(SesUretici.hisirti(0.05, 0.3).data, SesUretici.hisirti(0.05, 0.3).data)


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


func _bicim() -> SacintiBicimi:
	var bicim: SacintiBicimi = SacintiBicimi.new()
	bicim.omur = Vector2(0.1, 0.1)
	return bicim


func test_sacinti_sacar_soner_ve_uyur() -> void:
	var sacinti: Sacinti = add_child_autofree(Sacinti.new())
	assert_false(sacinti.is_processing(), "boşken iş yok")
	sacinti.sac(Vector2.ZERO, 9, _bicim())
	assert_eq(sacinti.adet(), 9)
	assert_true(sacinti.is_processing())
	await wait_seconds(0.4)
	assert_eq(sacinti.adet(), 0)
	assert_false(sacinti.is_processing())


func test_sacinti_az_harekette_ucte_bire_iner_ama_varisli_tane_eksilmez() -> void:
	Ayarlar.gecerli.az_hareket = true
	var sacinti: Sacinti = add_child_autofree(Sacinti.new())
	sacinti.sac(Vector2.ZERO, 9, _bicim())
	assert_eq(sacinti.adet(), 3)
	sacinti.temizle()
	watch_signals(sacinti)
	sacinti.sac(Vector2.ZERO, 4, _bicim(), Vector2(50, 0))
	assert_eq(sacinti.adet(), 4, "sayaç her taneyi bekler")
	await wait_seconds(0.4)
	assert_signal_emit_count(sacinti, "vardi", 4)


func test_taneler_bicimin_verdigi_araliktan_cikar() -> void:
	var bicim: SacintiBicimi = SacintiBicimi.new()
	bicim.renkler = [Color.RED, Color.BLUE]
	bicim.dagilma = 10.0
	bicim.yayilma = 0.5
	bicim.gecikme = 0.4
	var sacinti: Sacinti = add_child_autofree(Sacinti.new())
	sacinti.sac(Vector2(100, 100), 40, bicim)
	var en_uzak: float = 0.0
	for tane: Tane in sacinti._taneler:
		en_uzak = maxf(en_uzak, tane.yer.distance_to(Vector2(100, 100)))
		assert_between(tane.hiz.length(), bicim.hiz.x - 0.1, bicim.hiz.y + 0.1)
		assert_between(tane.hiz.angle(), -PI / 2.0 - 0.51, -PI / 2.0 + 0.51, "yukarı")
		assert_between(tane.boy, bicim.boy.x, bicim.boy.y)
		assert_between(tane.yas, -0.4, 0.0)
	assert_between(en_uzak, 5.0, 10.0)
	assert_eq(sacinti._taneler[1].renk, Color.BLUE)


func test_sacinti_sinirini_asmaz() -> void:
	var sacinti: Sacinti = add_child_autofree(Sacinti.new())
	for sira: int in 5:
		sacinti.sac(Vector2.ZERO, 50, _bicim())
	assert_eq(sacinti.adet(), 160)
	sacinti.en_cok = 200
	sacinti.sac(Vector2.ZERO, 50, _bicim())
	assert_eq(sacinti.adet(), 200, "sınırı oyun belirler")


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
