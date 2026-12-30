extends KabukTesti
## Hata kaydı cihazda kalır; "Sorun bildir" yalnız basılınca kopyalar.


## Motorun yazacağı hatayı dinleyiciye doğrudan verir: gerçek hata testi kırardı.
func _hata(ne: String, tur: int = Logger.ERROR_TYPE_SCRIPT) -> void:
	kabuk.hatalar.callv(
		"_log_error",
		["_isle", "res://src/a.gd", 7, "kod", ne, false, tur, [] as Array[ScriptBacktrace]]
	)


func _dosya() -> String:
	return FileAccess.get_file_as_string(hata_yolu)


func test_hata_surumuyle_yazilir_sonraki_acilista_durur() -> void:
	ac()
	assert_false(FileAccess.file_exists(hata_yolu), "hata yokken dosya da yok")
	_hata("bos nesne")
	var surum: String = ProjectSettings.get_setting("application/config/version")
	var satir: String = surum + " BETIK bos nesne @ res://src/a.gd:7 _isle"
	assert_eq(_dosya(), "1x " + satir)
	kapat()
	ac()
	_hata("bos nesne")
	assert_eq(_dosya(), "2x " + satir)
	_hata("", Logger.ERROR_TYPE_ERROR)
	assert_string_ends_with(_dosya(), "HATA kod @ res://src/a.gd:7 _isle")


## Motorun kendisi çağırır: uyarı, yayın paketinde de tutulan betik yeriyle gelir.
func test_motorun_uyarisi_betigin_yeriyle_yakalanir() -> void:
	ac()
	push_warning("deneme uyarisi")
	assert_string_contains(_dosya(), "UYARI deneme uyarisi @ res://tests/unit/sahne/test_sorun.gd:")
	kapat()
	var once: String = _dosya()
	push_warning("kabuk kapandı")
	assert_eq(_dosya(), once, "kapanan kabuk dinlemez")


func test_her_turun_adi_var_ve_ayni_anda_yazilabilir() -> void:
	ac()
	for tur: int in [
		Logger.ERROR_TYPE_ERROR,
		Logger.ERROR_TYPE_WARNING,
		Logger.ERROR_TYPE_SCRIPT,
		Logger.ERROR_TYPE_SHADER
	]:
		assert_has(HataDinleyici.TURLER, tur)
	var grup: int = WorkerThreadPool.add_group_task(func(_s: int) -> void: _hata("yan"), 64)
	WorkerThreadPool.wait_for_group_task_completion(grup)
	assert_string_starts_with(kabuk.hatalar.metin(), "64x ")


func test_sorun_bildir_yalniz_basilinca_kopyalar() -> void:
	ac()
	_hata("C:/Users/ad/x.png acilmadi")
	await dokun("KABUK_DURAKLAT")
	await dokun("KABUK_AYARLAR")
	await dokun("KABUK_SORUN")
	assert_eq(kabuk.akis.ustte(), KabukAkisi.Ekran.SORUN)
	assert_not_null(dugme("KABUK_KOPYALA"))
	await dokun("KABUK_KOPYALA")
	assert_not_null(dugme("KABUK_KOPYALANDI"))
	assert_eq(kabuk.akis.ustte(), KabukAkisi.Ekran.SORUN)
	await dokun("KABUK_GERI")
	await dokun("KABUK_SORUN")
	assert_not_null(dugme("KABUK_KOPYALA"), "yeniden açılınca yazı da baştan")


func test_kopyalanan_metin_surumu_ve_hatalari_tasir_kisiyi_tasimaz() -> void:
	ac()
	_hata("C:/Users/ad/x.png acilmadi")
	var metin: String = Cihaz.sorun_metni(Vector2i(360, 640), "tr", kabuk.hatalar.metin())
	var ust: String = metin.get_slice("\n", 0)
	assert_string_starts_with(ust, ProjectSettings.get_setting("application/config/name") as String)
	assert_string_ends_with(ust, ", 360x640, tr")
	assert_string_contains(metin, "‹klasör›/x.png acilmadi")
	for kisisel: String in [OS.get_unique_id(), OS.get_environment("USERNAME"), "Users"]:
		if not kisisel.is_empty():
			assert_false(metin.containsn(kisisel), "kişiyi ele veren parça var")


func test_paylasma_parcasi_aciksa_pencereyi_o_acar() -> void:
	ac()
	var paylasma: SahtePaylasma = SahtePaylasma.new()
	kabuk.oyun.platform = Platform.new(paylasma, null)
	_hata("bos nesne")
	kabuk._on_istendi(KabukArayuzu.Istek.KOPYALA)
	assert_eq(paylasma.metinler.size(), 1)
	assert_string_contains(paylasma.metinler[0], "bos nesne")
	assert_ne(kabuk._arayuz._kopyala.text, "KABUK_KOPYALANDI")


class SahtePaylasma:
	extends PlatformArkasi
	var metinler: Array[String] = []

	func paylas(metin: String, _gorsel_yolu: String) -> bool:
		metinler.append(metin)
		return true
