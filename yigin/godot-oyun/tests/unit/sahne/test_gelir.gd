extends KabukTesti
## Gelir ve Platform arayüzü: arkası boşken oyun aynen sürer; dolu arka oyunu bekletmez, aynı işlem
## ikinci kez ürün vermez, sahiplik internetsiz okunur.

const URUN: StringName = &"reklamsiz"

var _magaza: SahteMagaza
var _reklam: SahteReklam
var _sahiplik_yolu: String = yol.get_basename() + "-sahiplik.kbk"


func before_each() -> void:
	super.before_each()
	_sahipligi_sil()
	_magaza = SahteMagaza.new()
	_reklam = SahteReklam.new()


func after_each() -> void:
	super.after_each()
	_sahipligi_sil()


func _sahipligi_sil() -> void:
	for ek: String in ["", ".gecici", ".yedek", ".bozuk"]:
		if FileAccess.file_exists(_sahiplik_yolu + ek):
			DirAccess.remove_absolute(_sahiplik_yolu + ek)


func _kayit(kayit_yolu: String = _sahiplik_yolu) -> Kayit:
	return Kayit.new(kayit_yolu, 1, func(_eski: int, veri: Dictionary) -> Dictionary: return veri)


func _gelir() -> Gelir:
	return Gelir.new(_kayit(), _reklam, _magaza)


func test_arkasi_bosken_her_sey_yok_der_ve_oyun_surer() -> void:
	ac()
	var gelir: Gelir = kabuk.oyun.gelir
	watch_signals(gelir)
	assert_false(gelir.hazir_mi())
	assert_false(gelir.odullu_goster(&"can"))
	gelir.gecis_goster(&"tur_sonu")
	assert_false(gelir.satin_al(URUN))
	gelir.geri_yukle()
	assert_false(gelir.sahip_mi(URUN))
	assert_false(kabuk.oyun.platform.paylas("puanım 5"))
	assert_false(kabuk.oyun.platform.degerlendirme_iste())
	assert_signal_not_emitted(gelir, "odul_kazanildi")
	assert_signal_not_emitted(gelir, "urun_verildi")
	assert_false(get_tree().paused)
	assert_true(kabuk.akis.oynaniyor())


func test_kabuksuz_oyunda_da_bos_arayuz_vardir() -> void:
	var oyun: SahteOyun = autofree(SahteOyun.new())
	assert_false(oyun.gelir.satin_al(URUN))
	assert_false(oyun.platform.paylas(""))


## Cevap vermeyen reklam ve mağaza oyunu durdurmaz: çağrı aynı karede döner, ağaç yürür.
func test_cevapsiz_arka_oyunu_bekletmez() -> void:
	ac()
	var oyun: SahteOyun = kabuk.oyun
	oyun.gelir = _gelir()
	var kare: int = Engine.get_process_frames()
	assert_true(oyun.gelir.odullu_goster(&"can"))
	assert_true(oyun.gelir.satin_al(URUN))
	oyun.gelir.gecis_goster(&"tur_sonu")
	assert_eq(Engine.get_process_frames(), kare)
	var once: int = oyun.kare
	await wait_process_frames(5)
	assert_gt(oyun.kare, once + 2)
	assert_false(oyun.gelir.sahip_mi(URUN), "ödeme onaylanmadan ürün yok")
	assert_eq(_reklam.gosterilen, [&"can", &"tur_sonu"] as Array[StringName])
	assert_eq(_magaza.istenen, [URUN] as Array[StringName])


func test_odul_yalniz_izlenince_gelir_yuklu_degilken_gosterilmez() -> void:
	var gelir: Gelir = _gelir()
	watch_signals(gelir)
	gelir.odullu_goster(&"can")
	assert_signal_not_emitted(gelir, "odul_kazanildi")
	_reklam.izlendi(&"can")
	assert_signal_emitted_with_parameters(gelir, "odul_kazanildi", [&"can"])
	_reklam.yuklu = false
	assert_false(gelir.odullu_goster(&"can"))
	assert_eq(_reklam.gosterilen.size(), 1)


func test_ayni_islem_ikinci_kez_urun_vermez_yeniden_acilinca_da() -> void:
	var gelir: Gelir = _gelir()
	watch_signals(gelir)
	_magaza.ode(URUN, "i1")
	_magaza.ode(URUN, "i1")
	assert_signal_emit_count(gelir, "urun_verildi", 1)
	assert_signal_emitted_with_parameters(gelir, "urun_verildi", [URUN, "i1"])
	assert_eq(_magaza.teslim, ["i1", "i1"] as Array[String], "yinelenen işlem mağazada kapanır")
	_magaza = SahteMagaza.new()
	var acilan: Gelir = _gelir()
	watch_signals(acilan)
	_magaza.ode(URUN, "i1")
	assert_signal_not_emitted(acilan, "urun_verildi")
	_magaza.ode(URUN, "")
	assert_signal_not_emitted(acilan, "urun_verildi", "kimliksiz işlem")
	assert_eq(_magaza.teslim, ["i1"] as Array[String])


func test_sahiplik_magazasiz_okunur() -> void:
	ac()
	kabuk.oyun.gelir = _gelir()
	_magaza.ode(URUN, "i1")
	kapat()
	ac()
	assert_false(kabuk.oyun.gelir.satin_al(URUN), "mağaza yok")
	assert_true(kabuk.oyun.gelir.sahip_mi(URUN))
	assert_false(kabuk.oyun.gelir.sahip_mi(&"jeton"))


## Sinyal gelince ürün diskte olmalı: oyun hemen ardından çökebilir.
func test_urun_verilmeden_once_yazilir() -> void:
	var gelir: Gelir = _gelir()
	var diskte: Array[bool] = []
	gelir.urun_verildi.connect(
		func(urun: StringName, _islem: String) -> void:
			diskte.append(Gelir.new(_kayit(), null, null).sahip_mi(urun))
	)
	gelir.geri_yukle()
	assert_eq(diskte, [true] as Array[bool])


## Yazılamayan ürün verilmez, mağazaya da "teslim ettim" denmez: işlem yeniden gelir.
func test_yazilamayan_urun_verilmez_ve_teslim_sayilmaz() -> void:
	var engelli: String = "user://deneme/engel-%d.kbk" % OS.get_process_id()
	DirAccess.make_dir_recursive_absolute(engelli + ".gecici")
	var gelir: Gelir = Gelir.new(_kayit(engelli), _reklam, _magaza)
	watch_signals(gelir)
	_magaza.ode(URUN, "i1")
	assert_push_warning("sahiplik yazilamadi")
	assert_signal_not_emitted(gelir, "urun_verildi")
	assert_false(gelir.sahip_mi(URUN))
	assert_eq(_magaza.teslim.size(), 0)
	DirAccess.remove_absolute(engelli + ".gecici")
	_magaza.ode(URUN, "i1")
	assert_signal_emit_count(gelir, "urun_verildi", 1)
	assert_eq(_magaza.teslim, ["i1"] as Array[String])
	DirAccess.remove_absolute(engelli)


func test_platform_acik_parcaya_iletir() -> void:
	var arka: SahtePlatform = SahtePlatform.new()
	var platform: Platform = Platform.new(arka, null)
	assert_true(platform.paylas("puanım 5", "user://kare.png"))
	assert_eq(arka.paylasilan, ["puanım 5", "user://kare.png"] as Array[String])
	assert_false(platform.degerlendirme_iste(), "o parça kapalı")


class SahtePlatform:
	extends PlatformArkasi
	var paylasilan: Array[String] = []

	func paylas(metin: String, gorsel_yolu: String) -> bool:
		paylasilan.append_array([metin, gorsel_yolu])
		return true
