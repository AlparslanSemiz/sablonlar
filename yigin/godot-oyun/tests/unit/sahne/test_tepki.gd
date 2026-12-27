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
	Titretici.yapan = Input.vibrate_handheld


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
	var sayi: int = 0
	for calar: AudioStreamPlayer in _ana._tepki._ses.get_children():
		sayi += int(calar.playing)
	return sayi


func test_hamle_ses_tane_titresim_ve_sarsinti_verir() -> void:
	_oyunu_ac()
	_ana.basla(7)
	var boy: int = _oyna()
	assert_gte(boy, Tepki.BUYUK, "tohum 7'de büyük grup var")
	assert_eq(_ana._tepki._sacinti.adet(), boy * 5)
	assert_eq(_titresim, 1)
	assert_eq(_calan(), 1)
	assert_ne(_ana._tepki.kayma(0.01), Vector2.ZERO)


func test_kapali_ayarlar_hepsini_susturur() -> void:
	_oyunu_ac()
	_ana.basla(7)
	for ayar: String in ["ses", "titresim", "az_hareket"]:
		kabuk._on_ayar_secildi(ayar)
	var boy: int = _oyna()
	assert_eq(_ana._tepki._sacinti.adet(), boy * 2, "5 tanenin üçte biri, yukarı yuvarlanır")
	assert_eq(_titresim, 0)
	assert_eq(_calan(), 0)
	assert_eq(_ana._tepki.kayma(0.01), Vector2.ZERO)


func test_el_yalniz_ilk_turun_ilk_hamlesine_dek_gorunur() -> void:
	_oyunu_ac()
	assert_true(_ana._ipucu.visible)
	_oyna()
	assert_false(_ana._ipucu.visible)
	_ana.rekor = 5
	_ana.baslat()
	assert_false(_ana._ipucu.visible, "bir tur bitirmiş oyuncu bilir")


func test_yeni_rekor_kutlanir_ilk_rekor_kutlanmaz() -> void:
	_oyunu_ac()
	for rekor: int in [0, 1]:
		_ana.basla(7)
		_ana.tur.hamle = 1
		_ana.rekor = rekor
		_titresim = 0
		_oyna()
		assert_eq(_titresim, 1 + rekor, "kutlama ikinci titreşimdir")


func test_kapanan_kabuk_ayarini_geride_birakmaz() -> void:
	_oyunu_ac()
	kabuk._on_ayar_secildi("ses")
	assert_false(Ayarlar.gecerli.ses)
	kapat()
	assert_true(Ayarlar.gecerli.ses)
