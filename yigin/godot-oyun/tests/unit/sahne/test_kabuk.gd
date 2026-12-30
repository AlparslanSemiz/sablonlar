extends KabukTesti
## Kabuk sahte oyunla, gerçek dokunuş ve sistem bildirimiyle sınanır.


func _oyun() -> SahteOyun:
	return kabuk.oyun as SahteOyun


func _ekran_adi() -> String:
	return KabukAkisi.Ekran.find_key(kabuk.akis.ustte())


## İlk açılıştan sonra menüyle açılmış uygulama.
func _menude_ac() -> void:
	ac()
	_oyun().sayi = 0
	_kaydedip_kapat()
	ac()
	assert_eq(_ekran_adi(), "MENU")


func _kaydedip_kapat() -> void:
	bildir(NOTIFICATION_WM_CLOSE_REQUEST)
	kapat()


func test_ilk_acilis_menusuz_sonraki_menuyle() -> void:
	ac()
	assert_eq(_ekran_adi(), "OYUN")
	assert_eq(_oyun().cagrilar, ["baslat"] as Array[String])
	assert_false(get_tree().paused)
	kapat()
	assert_false(get_tree().paused, "kapanan kabuk ağacı durmuş bırakmaz")
	ac()
	assert_eq(_ekran_adi(), "MENU")


func test_menude_tek_buyuk_dugme_en_cok_uc_simge() -> void:
	_menude_ac()
	await wait_process_frames(2)
	var kucuk: int = 0
	for aday: Node in kabuk.find_children("*", "Button", true, false):
		var bulunan: Button = aday
		if bulunan.is_visible_in_tree() and bulunan is SimgeDugmesi:
			kucuk += 1
	assert_between(kucuk, 1, 3)
	assert_gt(dugme("KABUK_OYNA").size.y, 60.0)
	assert_false(kabuk.oyun.visible, "arkada yuva görünür, oyun değil")
	await dokun("KABUK_OYNA")
	assert_eq(_ekran_adi(), "OYUN")
	assert_eq(_oyun().sayi, 1)
	assert_true(kabuk.oyun.visible)


func test_menu_arkasindaki_yuvaya_oyunun_sahnesi_konur() -> void:
	ac()
	kapat()
	var arka: ColorRect = ColorRect.new()
	arka.name = "Arka"
	var sahne: PackedScene = PackedScene.new()
	sahne.pack(arka)
	arka.free()
	kabuk = Kabuk.new()
	kabuk.menu_arkasi = sahne
	kabuk.oyun_sahnesi = SahteOyun.sahne()
	kabuk.kayit_yolu = yol
	add_child(kabuk)
	var konan: ColorRect = kabuk.find_child("Arka", true, false)
	assert_true(konan.is_visible_in_tree())
	kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
	assert_false(konan.is_visible_in_tree())


func test_duraklat_oyunu_durdurur_devam_yurutur() -> void:
	ac()
	await dokun("KABUK_DURAKLAT")
	assert_eq(_ekran_adi(), "DURAKLAT")
	var kare: int = _oyun().kare
	await wait_process_frames(5)
	assert_eq(_oyun().kare, kare, "oyun durakta ilerlemez")
	for anahtar: String in ["KABUK_DEVAM", "KABUK_BASTAN", "KABUK_AYARLAR", "KABUK_MENU"]:
		assert_not_null(dugme(anahtar), anahtar)
	await dokun("KABUK_DEVAM")
	assert_eq(_ekran_adi(), "OYUN")
	await wait_process_frames(5)
	assert_gt(_oyun().kare, kare)
	assert_eq(_oyun().cagrilar, ["baslat", "duraklat", "yurut"] as Array[String])


func test_bastan_basla_onay_ister() -> void:
	ac()
	_oyun().sayi = 9
	await dokun("KABUK_DURAKLAT")
	await dokun("KABUK_BASTAN")
	assert_eq(_ekran_adi(), "ONAY")
	assert_eq(_oyun().sayi, 9)
	await dokun("KABUK_VAZGEC")
	assert_eq(_ekran_adi(), "DURAKLAT")
	assert_eq(_oyun().sayi, 9)
	await dokun("KABUK_BASTAN")
	await dokun("KABUK_BASTAN")
	assert_eq(_ekran_adi(), "OYUN")
	assert_eq(_oyun().sayi, 1)


func test_cift_dokunusun_ikincisi_yeni_ekrana_gecmez() -> void:
	ac()
	Engine.time_scale = 0.01  # dolu makinede kareler uzar, kilit dokunuştan önce açılmasın
	kabuk._on_istendi(KabukArayuzu.Istek.DURAKLAT)
	await wait_process_frames(2)
	await dokun_hemen("KABUK_DEVAM")
	assert_eq(_ekran_adi(), "DURAKLAT", "ekran yeni açıldı")
	Engine.time_scale = 1.0
	await dokun("KABUK_DEVAM")
	assert_eq(_ekran_adi(), "OYUN")


func test_geri_hareketi_oyunda_duraklatir_panelde_geri_gider_menude_cikar() -> void:
	ac()
	for beklenen: String in ["DURAKLAT", "OYUN", "DURAKLAT"]:
		bildir(NOTIFICATION_WM_GO_BACK_REQUEST)
		assert_eq(_ekran_adi(), beklenen)
	for istek: KabukArayuzu.Istek in [KabukArayuzu.Istek.AYARLAR, KabukArayuzu.Istek.ONAY_ISTE]:
		kabuk._on_istendi(istek)
		assert_ne(_ekran_adi(), "DURAKLAT")
		bildir(NOTIFICATION_WM_GO_BACK_REQUEST)
		assert_eq(_ekran_adi(), "DURAKLAT")
	kabuk._on_istendi(KabukArayuzu.Istek.MENU)
	assert_eq(cikis_sayisi, 0)
	assert_false(get_tree().quit_on_go_back, "yoksa Godot kendisi çıkar")
	bildir(NOTIFICATION_WM_GO_BACK_REQUEST)
	assert_eq(cikis_sayisi, 1)
	assert_eq(_ekran_adi(), "MENU")


func test_esc_geri_hareketidir() -> void:
	ac()
	await wait_process_frames(2)
	for basili: bool in [true, false]:
		var olay: InputEventKey = InputEventKey.new()
		olay.keycode = KEY_ESCAPE
		olay.pressed = basili
		Input.parse_input_event(olay)
		await wait_process_frames(2)
	assert_eq(_ekran_adi(), "DURAKLAT")


func test_arkaya_gecince_ve_telefon_gelince_duraklar() -> void:
	for ne: int in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT]:
		ac()
		if _ekran_adi() == "MENU":
			kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
		bildir(ne)
		assert_eq(_ekran_adi(), "DURAKLAT")
		assert_true(get_tree().paused)
		bildir(NOTIFICATION_APPLICATION_RESUMED)
		bildir(NOTIFICATION_APPLICATION_FOCUS_IN)
		assert_eq(_ekran_adi(), "DURAKLAT", "dönünce oyuncu kendisi sürdürür")
		bildir(ne)
		assert_eq(_ekran_adi(), "DURAKLAT", "ikinci bildirim bir şey değiştirmez")
		kapat()


func test_yarim_tur_menuye_donunce_surer() -> void:
	ac()
	_oyun().sayi = 7
	await dokun("KABUK_DURAKLAT")
	await dokun("KABUK_MENU")
	assert_eq(_ekran_adi(), "MENU")
	assert_null(dugme("KABUK_OYNA"))
	await dokun("KABUK_DEVAM_ET")
	assert_eq(_ekran_adi(), "OYUN")
	assert_eq(_oyun().sayi, 7)
	assert_does_not_have(_oyun().cagrilar.slice(1), "baslat")


## Her kapanış yolu: sistem öldürür (arkaya geçiş), pencere kapanır, menüden çıkılır.
func test_yarim_tur_uygulama_kapaninca_surer() -> void:
	var yollar: Array[int] = [
		NOTIFICATION_APPLICATION_PAUSED,
		NOTIFICATION_APPLICATION_FOCUS_OUT,
		NOTIFICATION_WM_CLOSE_REQUEST,
	]
	for ne: int in yollar:
		kaydi_sil()
		ac()
		_oyun().sayi = 40
		_oyun().rekor = 12
		bildir(ne)
		kapat()
		ac()
		assert_eq(_ekran_adi(), "MENU")
		assert_not_null(dugme("KABUK_DEVAM_ET"))
		kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
		assert_eq(_oyun().sayi, 40)
		assert_eq(_oyun().rekor, 12)
		assert_eq(_oyun().cagrilar, ["surdur", "duraklat", "yurut"] as Array[String])
		kapat()


func test_biten_tur_surdurulmez() -> void:
	ac()
	_oyun().sayi = 0
	_kaydedip_kapat()
	ac()
	assert_not_null(dugme("KABUK_OYNA"))
	kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
	assert_eq(_oyun().cagrilar, ["duraklat", "baslat", "yurut"] as Array[String])


func test_bozuk_kayit_oyunu_dusurmez() -> void:
	ac()
	kapat()
	var dosya: FileAccess = FileAccess.open(yol, FileAccess.WRITE)
	dosya.store_string("bozuk")
	dosya.close()
	ac()
	assert_eq(_ekran_adi(), "OYUN", "yedek de yok: ilk açılış gibi")
	assert_eq(_oyun().sayi, 1)


func test_anlamsiz_tur_ve_bolumler_oyunu_dusurmez() -> void:
	var kayit: Kayit = Kayit.new(yol, 1, func(_e: int, v: Dictionary) -> Dictionary: return v)
	kayit.yaz({"tur": {"sayi": "x"}, "ilerleme": [], "ayarlar": 3})
	ac()
	assert_eq(_ekran_adi(), "MENU")
	assert_not_null(dugme("KABUK_OYNA"))


func test_eski_surum_kaydi_oyunun_gocuyle_acilir() -> void:
	var kayit: Kayit = Kayit.new(yol, 1, Callable())
	kayit.yaz({"tur": {"adet": 5}, "ilerleme": {"rekor": 3}, "ayarlar": {"ses": false}})
	ac(SahteOyun.sahne(2))
	kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
	assert_eq(_oyun().sayi, 5)
	assert_eq(_oyun().rekor, 3)
	assert_false(kabuk.ayarlar.ses)


func test_ayarlar_aninda_etkili_ve_kalici() -> void:
	_menude_ac()
	await dokun("KABUK_AYARLAR")
	await wait_seconds(KabukArayuzu.KILIT + 0.05)
	var ilk_dil: String = kabuk.ayarlar.dil
	for ad: String in ["SES", "MUZIK", "TITRESIM", "AZ_HAREKET", "DIL"]:
		await dokun_hemen("KABUK_" + ad)
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index("Ses")))
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index("Muzik")))
	assert_false(_oyun().ses, "oyun da öğrenir")
	assert_ne(kabuk.ayarlar.dil, ilk_dil)
	assert_eq(TranslationServer.get_locale(), kabuk.ayarlar.dil)
	var beklenen: Dictionary = kabuk.ayarlar.sozluk()
	assert_false(kabuk.ayarlar.titresim)
	kapat()  # kaydetmeden öldü: ayar değişince zaten yazılmıştı
	ac()
	assert_eq(kabuk.ayarlar.sozluk(), beklenen)
	assert_true(AudioServer.is_bus_mute(AudioServer.get_bus_index("Ses")))
	kabuk._on_ayar_secildi("ses")
	kabuk._on_ayar_secildi("muzik")
	assert_false(AudioServer.is_bus_mute(AudioServer.get_bus_index("Ses")))


func test_dil_degisince_yazi_degisir() -> void:
	ac()
	bildir(NOTIFICATION_WM_GO_BACK_REQUEST)
	var devam: Button = dugme("KABUK_DEVAM")
	while kabuk.ayarlar.dil != "tr":
		kabuk._on_ayar_secildi("dil")
	assert_eq(devam.atr(devam.text), "Devam")
	kabuk._on_ayar_secildi("dil")
	assert_eq(devam.atr(devam.text), "Resume")


## Ana sahne olmadan açılan kabuk (test, robot) yol verilmese de oyuncunun dosyasını seçmez.
func test_yol_verilmeyen_deneme_oyuncunun_kaydina_yazmaz() -> void:
	var once: String = FileAccess.get_md5(Kabuk.GERCEK_KAYIT)
	kabuk = Kabuk.new()
	kabuk.oyun_sahnesi = SahteOyun.sahne()
	add_child(kabuk)
	kabuk.kaydet()
	assert_eq(kabuk.kayit_yolu, Kabuk.DENEME_KAYDI)
	assert_eq(FileAccess.get_md5(Kabuk.GERCEK_KAYIT), once)
	DirAccess.remove_absolute(Kabuk.DENEME_KAYDI)
