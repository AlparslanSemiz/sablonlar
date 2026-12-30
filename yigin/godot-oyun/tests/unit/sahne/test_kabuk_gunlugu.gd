extends KabukTesti
## Telefonda sınama satırları: deneme paketinde her olay bir satır, yayın paketinde hiçbiri.


## Beş sınamanın hepsini yaptırır: çentik, geri, dil, arkaya geçiş, öldürülüp yeniden açılış.
func _hepsini_yap(acik: bool) -> void:
	gunluk_acik = acik
	ac()
	kabuk.ayarlar.dil = "en"
	kabuk.oyun.surdur({"sayi": 7})
	bildir(NOTIFICATION_WM_GO_BACK_REQUEST)
	kabuk._on_ayar_secildi("dil")
	bildir(NOTIFICATION_APPLICATION_FOCUS_OUT)
	bildir(NOTIFICATION_APPLICATION_PAUSED)
	kapat()
	ac()
	bildir(NOTIFICATION_WM_GO_BACK_REQUEST)


func test_deneme_paketinde_her_olay_bir_satirdir() -> void:
	_hepsini_yap(true)
	var ozet: String = var_to_str({"sayi": 7}).md5_text().left(8)
	var centik: String = "KABUK centik pencere=360x640 sol=0 ust=0 sag=0 alt=0 birim=1.00"
	assert_eq(
		satirlar[0].get_slice(" dil=", 0), "KABUK acilis tur=yeni ozet=%s ekran=OYUN" % _bir()
	)
	var az: int = int(Cihaz.az_hareket())
	var hareket: String = "KABUK hareket %s secildi=0 az=%d" % [Cihaz.hareket_ozeti(), az]
	assert_eq(satirlar[1], hareket)
	assert_eq(satirlar[2], centik)
	assert_eq(
		satirlar.slice(3),
		(
			[
				"KABUK geri OYUN>DURAKLAT",
				"KABUK dil en>tr yazi=Devam",
				"KABUK arkaplan olay=odak ekran=DURAKLAT kayit=tamam ozet=" + ozet,
				"KABUK arkaplan olay=durdu ekran=DURAKLAT kayit=tamam ozet=" + ozet,
				"KABUK acilis tur=surdu ozet=%s ekran=MENU dil=tr" % ozet,
				hareket,
				centik,
				"KABUK geri MENU>CIKIS",
			]
			as Array[String]
		)
	)


func _bir() -> String:
	return var_to_str({"sayi": 1}).md5_text().left(8)


func test_yayin_paketinde_hicbir_satir_yazilmaz() -> void:
	_hepsini_yap(false)
	assert_eq(cikis_sayisi, 1, "olaylar gerçekten oldu")
	assert_eq(satirlar, [] as Array[String])


func test_gunlugu_yalniz_deneme_paketi_acar() -> void:
	assert_eq(KabukGunlugu.new().acik, OS.is_debug_build())


func test_centik_payi_pencere_pikselidir() -> void:
	ac()
	satirlar.clear()
	kabuk.guvenli_oku = func() -> Rect2: return Rect2(10, 40, 330, 580)
	kabuk._yerlestir()
	var beklenen: String = "KABUK centik pencere=360x640 sol=10 ust=40 sag=20 alt=20 birim=1.00"
	assert_eq(satirlar, [beklenen] as Array[String])


func test_reddedilen_ve_olmayan_tur_ayirt_edilir() -> void:
	var kayit: Kayit = Kayit.new(yol, 1, Callable())
	for beklenen: Array in [["reddedildi", {"sayi": "x"}], ["yok", {}]]:
		satirlar.clear()
		kayit.yaz({"tur": beklenen[1]})
		ac()
		assert_string_starts_with(satirlar[0], "KABUK acilis tur=%s ozet=yok" % beklenen[0])
		kapat()
