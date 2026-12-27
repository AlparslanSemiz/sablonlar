extends KabukTesti
## İlk tur, oyunu hiç bilmeyen oyuncuyla geçilir: robot yalnız ekrandaki eli izler.

const ANA: PackedScene = preload("res://src/ana/ana.tscn")
const EKRANLAR: Array[Vector2i] = [
	Vector2i(320, 568), Vector2i(360, 640), Vector2i(1080, 2400), Vector2i(640, 360)
]
const TOHUM: int = 5
## GUT'un kendi arayüzü 128. katmandadır; altında kalan oyuna dokunma ulaşmaz.
const GUT_USTU: int = 129


func before_all() -> void:
	super()
	var katman: CanvasLayer = CanvasLayer.new()
	katman.layer = GUT_USTU
	add_child(katman)
	kap = katman


func after_all() -> void:
	super()
	kap.queue_free()


func _ana() -> Ana:
	return kabuk.oyun as Ana


## Ekran yeni açıldığında dokunma kısa süre kapalıdır.
func _oyunda_bekle() -> void:
	await wait_seconds(KabukArayuzu.KILIT + 0.05)


func test_her_adim_yalniz_ipucu_izlenerek_gecilir() -> void:
	assert_gt(OgretmeAdimlari.ADIMLAR.size(), 0)
	for ekran: Vector2i in EKRANLAR:
		for tohum: int in TOHUM:
			kaydi_sil()
			ac(ANA, ekran)
			_ana().basla(tohum)
			await _oyunda_bekle()
			var sonuc: String = await OgretmeRobotu.oyna(kabuk, _ana()._ogretme)
			assert_eq(sonuc, "", "%s, tohum %d" % [ekran, tohum])
			assert_lt(_ana().tur.hamle, 20, "robot gerçekten oynadı")
			kapat()


func test_ogretme_kaldigi_adimdan_surer_bitince_donmez() -> void:
	ac(ANA)
	await _oyunda_bekle()
	await OgretmeRobotu._izle(OgretmeRobotu._gorunen_el(kabuk))
	assert_eq(_ana()._ogretme.sira, 1)
	bildir(NOTIFICATION_WM_CLOSE_REQUEST)
	kapat()
	ac(ANA)
	kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
	assert_eq(_ana()._ogretme.sira, 1)
	assert_not_null(OgretmeRobotu._gorunen_el(kabuk))
	await _oyunda_bekle()
	assert_eq(await OgretmeRobotu.oyna(kabuk, _ana()._ogretme), "")
	bildir(NOTIFICATION_WM_CLOSE_REQUEST)
	kapat()
	ac(ANA)
	kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
	assert_null(OgretmeRobotu._gorunen_el(kabuk))


func test_ogretmesiz_surumun_kaydinda_eski_oyuncuya_ogretilmez() -> void:
	ac(ANA)
	_ana().ilerleme_yukle({"rekor": 0})
	assert_false(_ana()._ogretme.bitti_mi())
	_ana().ilerleme_yukle({"rekor": 50})
	assert_true(_ana()._ogretme.bitti_mi())


## Robotun kendisi: bozuk öğretmeyi yakalar.
func test_robot_yolda_birakan_ogretmeyi_soyler() -> void:
	ac(ANA)
	_ana().basla(1)
	await _oyunda_bekle()
	var ogretme: Ogretme = _ana()._ogretme
	var el: ElIpucu = OgretmeRobotu._gorunen_el(kabuk)
	el.hide()
	var bas: String = "adım 1 (bir_grup): "
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), bas + "ekranda ipucu yok")
	var dogru: PackedVector2Array = el.yol()
	el.goster([Vector2(-50, 10)])
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), bas + "ipucu ekranın dışında")
	el.goster([Vector2(200, 5)])
	var gecmedi: String = bas + "ipucu izlendi, adım geçilmedi"
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), gecmedi, "yanlış yer")
	el.goster(dogru)
	var ortu: ColorRect = ColorRect.new()
	ortu.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	kabuk._arayuz.add_child(ortu)
	await wait_process_frames(2)
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), gecmedi, "üstü örtülü")
	ortu.free()
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), "")
	el.goster(dogru)
	assert_eq(await OgretmeRobotu.oyna(kabuk, ogretme), "öğretme bitti, ipucu hâlâ ekranda")
