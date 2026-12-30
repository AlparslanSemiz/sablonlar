extends KabukTesti
## Örnek oyun his parçalarını hamleye bağlar; ayar kabukta değişince hepsi uyar.

const ANA: PackedScene = preload("res://src/ana/ana.tscn")

var _ana: Ana
var _titresim: int = 0


func before_each() -> void:
	super.before_each()
	_titresim = 0
	Titretici.yapan = func(_ms: int, _guc: float) -> void: _titresim += 1


func after_all() -> void:
	super.after_all()
	Titretici.yapan = Titretici.parcadan()


func _oyunu_ac() -> void:
	ac(ANA)
	_ana = kabuk.oyun
	for ayar: String in ["ses", "titresim"]:
		if not kabuk.ayarlar.get(ayar):
			kabuk._on_ayar_secildi(ayar)
	if kabuk.ayarlar.az_hareket:
		kabuk._on_ayar_secildi("az_hareket")


## En büyük grubu oynar.
func _oyna() -> int:
	var hucre: int = Strateji.new("acgozlu", 1).sec(_ana.tur)
	var boy: int = _ana.tur.grup(hucre).size()
	_ana.get_node("Tahta").emit_signal("hucre_secildi", hucre)
	return boy


func _calan() -> int:
	return KabukSesi.yonetici.sound_effects.busy_players.size()


## Ekrandaki tane sayısı; sayılan gider.
func _taneler(efekt: String) -> int:
	var toplam: int = 0
	for parca: Node in get_tree().root.find_children(
		"_juicee_%s*" % efekt, "CPUParticles2D", true, false
	):
		toplam += (parca as CPUParticles2D).amount
		parca.free()
	return toplam


func test_hamle_ses_tane_titresim_ve_sarsinti_verir() -> void:
	_oyunu_ac()
	_ana.basla(7)
	_taneler("burst")
	watch_signals(_ana._tepki._sarsinti)
	var boy: int = _oyna()
	assert_gte(boy, Tepki.BUYUK, "tohum 7'de büyük grup var")
	assert_eq(_taneler("burst"), boy * 8)
	assert_eq(_titresim, 1)
	assert_eq(_calan(), 1)
	assert_false(AudioServer.is_bus_mute(AudioServer.get_bus_index("Ses")))
	assert_signal_emit_count(_ana._tepki._sarsinti, "started", 1)
	assert_not_null(_ana.get_viewport().get_camera_2d(), "sarsılacak kamera")


func test_kapali_ayarlar_hepsini_susturur() -> void:
	_oyunu_ac()
	_ana.basla(7)
	for ayar: String in ["ses", "titresim", "az_hareket"]:
		kabuk._on_ayar_secildi(ayar)
	_taneler("burst")
	watch_signals(_ana._tepki._sarsinti)
	var boy: int = _oyna()
	assert_eq(_taneler("burst"), boy * 2, "8 tanenin dörtte biri")
	assert_eq(_titresim, 0)
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index("Ses")))
	assert_signal_not_emitted(_ana._tepki._sarsinti, "started")
	assert_true(JuiceeEffect.accessibility.no_haptics)


func test_el_ogretme_bitene_dek_gorunur() -> void:
	_oyunu_ac()
	for adim: Dictionary in OgretmeAdimlari.ADIMLAR:
		assert_true(_ana._ipucu.visible, str(adim))
		_oyna()
	assert_false(_ana._ipucu.visible)
	_ana.baslat()
	assert_false(_ana._ipucu.visible, "öğrenen oyuncuya yeniden gösterilmez")


func test_yeni_rekor_kutlanir_ilk_rekor_kutlanmaz() -> void:
	_oyunu_ac()
	for rekor: int in [0, 1]:
		_ana.basla(7)
		_ana.tur.hamle = 1
		_ana.rekor = rekor
		_titresim = 0
		_taneler("confetti")
		_oyna()
		assert_eq(_titresim, 1 + rekor, "kutlama ikinci titreşimdir")
		assert_eq(_taneler("confetti"), 90 * rekor, "iki köşeden 45'er kâğıt")


func test_kutlama_az_harekette_seyrelir() -> void:
	_oyunu_ac()
	kabuk._on_ayar_secildi("az_hareket")
	_taneler("confetti")
	_ana._tepki.kutla(Rect2(0, 0, 100, 100))
	assert_eq(_taneler("confetti"), 22, "köşe başına 45'in dörtte biri")


func test_kapanan_kabuk_ayarini_geride_birakmaz() -> void:
	_oyunu_ac()
	for ayar: String in ["ses", "titresim", "az_hareket"]:
		kabuk._on_ayar_secildi(ayar)
	assert_false(Ayarlar.gecerli.ses)
	assert_true(JuiceeEffect.accessibility.reduced_motion)
	kapat()
	assert_true(Ayarlar.gecerli.ses)
	assert_false(JuiceeEffect.accessibility.reduced_motion)
	assert_false(JuiceeEffect.accessibility.no_screenshake)
	assert_false(JuiceeEffect.accessibility.no_haptics)
	assert_null(KabukSesi.yonetici)
