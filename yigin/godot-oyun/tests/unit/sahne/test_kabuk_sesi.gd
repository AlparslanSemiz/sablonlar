extends GutTest
## Ses yöneticisi: doğru yoldan çalar, kabuksuz susar, giderken iz bırakmaz.

const SES: AudioStream = preload("res://varlik/ses/pop.wav")


func before_each() -> void:
	KabukSesi.kur(self, SES)


func after_each() -> void:
	var yonetici: Node = KabukSesi.yonetici
	KabukSesi.kapat()
	if yonetici != null:
		yonetici.free()


func test_ses_hafif_oynar_ezgi_oynamaz() -> void:
	var perdeler: Array[float] = []
	for sira: int in 6:
		var calar: AudioStreamPlayer = KabukSesi.cal(SES, 2.0)
		assert_eq(calar.bus, &"Ses")
		assert_between(calar.pitch_scale, 1.92, 2.08)
		if calar.pitch_scale not in perdeler:
			perdeler.append(calar.pitch_scale)
	assert_gt(perdeler.size(), 1)
	assert_eq(KabukSesi.cal_tam(SES, 1.5).pitch_scale, 1.5)


func test_dugme_ortam_ve_muzik_kendi_yolundan_calar() -> void:
	KabukSesi.tikla()
	assert_eq(KabukSesi.yonetici.ui_sound_effects.busy_players[0].bus, &"Ses")
	assert_eq(KabukSesi.yonetici.play_ambient_sound(SES).bus, &"Ses")
	KabukSesi.muzik(SES)
	assert_eq(KabukSesi.yonetici.music.busy_players[0].bus, &"Muzik")


func test_calan_ses_bitene_dek_caliyor_denir() -> void:
	assert_false(KabukSesi.caliyor())
	KabukSesi.cal(SES)
	assert_true(KabukSesi.caliyor())
	await wait_until(func() -> bool: return not KabukSesi.caliyor(), 3.0)
	assert_false(KabukSesi.caliyor())
	KabukSesi.tikla()
	assert_true(KabukSesi.caliyor(), "düğme sesi de beklenir")


func test_kabuk_yokken_hepsi_sessizce_gecilir() -> void:
	KabukSesi.yonetici.free()
	KabukSesi.kapat()
	KabukSesi.tikla()
	KabukSesi.muzik(SES)
	assert_null(KabukSesi.cal(SES))
	assert_false(KabukSesi.caliyor())
	assert_false(Engine.has_singleton("SoundManager"))


func test_dugme_sesi_verilmeyen_oyunda_dugme_sessizdir() -> void:
	KabukSesi.tik = null
	KabukSesi.tikla()
	assert_false(KabukSesi.caliyor())
