extends KabukTesti
## Kabuğun dokunma tepkisi: panel sıçrayarak açılır, düğme çöker ve ses verir; ayara uyar.

const TIK: AudioStream = preload("res://varlik/ses/tap.wav")


func _tik_sayisi() -> int:
	return KabukSesi.yonetici.ui_sound_effects.busy_players.size()


func _panel() -> KabukPaneli:
	return kabuk._arayuz._duraklat


func test_panel_buyuyerek_acilir_az_harekette_yerinde_durur() -> void:
	ac()
	watch_signals(_panel()._acilis)
	kabuk.ayarlar.az_hareket = false
	kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
	assert_signal_emit_count(_panel()._acilis, "started", 1)
	await wait_seconds(0.5)
	assert_eq(_panel().scale, Vector2.ONE)
	assert_signal_emit_count(_panel()._acilis, "finished", 1)
	kabuk._on_istendi(KabukArayuzu.Istek.DEVAM)
	kabuk.ayarlar.az_hareket = true
	kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
	assert_signal_emit_count(_panel()._acilis, "started", 1)
	assert_eq(_panel().scale, Vector2.ONE)


func test_yarida_kapanip_acilan_panel_tam_boya_gelir() -> void:
	ac()
	kabuk.ayarlar.az_hareket = false
	for tekrar: int in 2:
		kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
		await wait_physics_frames(3)
		kabuk._on_istendi(KabukArayuzu.Istek.DEVAM)
	kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
	await wait_seconds(0.5)
	assert_eq(_panel().scale, Vector2.ONE)


func test_kabuk_dugmesi_ve_ayar_satiri_ses_verir() -> void:
	ac()
	assert_null(KabukSesi.tik, "ses vermeyen oyunda düğme sessizdir")
	KabukSesi.tik = TIK
	kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
	assert_eq(_tik_sayisi(), 1)
	kabuk._on_ayar_secildi("muzik")
	assert_eq(_tik_sayisi(), 2)


func test_kabuk_dugmesi_basilinca_coker_boyu_degismez() -> void:
	var tema: Theme = KabukTemasi.kur(KabukPaleti.new())
	for tur: StringName in [&"Button", KabukTemasi.BIRINCIL, KabukTemasi.SIMGE]:
		var duran: StyleBoxFlat = tema.get_stylebox("normal", tur)
		var basik: StyleBoxFlat = tema.get_stylebox("pressed", tur)
		assert_eq(duran.border_width_bottom, 4)
		assert_eq(basik.border_width_bottom, 0)
		assert_eq(basik.content_margin_top - duran.content_margin_top, 2.0, "yazı iner")
		assert_eq(duran.get_minimum_size(), basik.get_minimum_size())


func test_cizilen_simge_dugmeyle_birlikte_iner() -> void:
	var dugme: Button = add_child_autofree(Button.new())
	assert_eq(KabukTemasi.kayma(dugme), Vector2(0, -2))
	dugme.toggle_mode = true
	dugme.button_pressed = true
	assert_eq(KabukTemasi.kayma(dugme), Vector2.ZERO)
