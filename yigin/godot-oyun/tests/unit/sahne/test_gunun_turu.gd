extends KabukTesti
## Günün turu: menüden açılır, sıradan yarım turu silmez, bittiğinde takvime yazılır.

const PAZAR: Dictionary = {"year": 2027, "month": 3, "day": 28}

var _bugun: int


func before_each() -> void:
	super()
	_bugun = Gunluk.gun_no(PAZAR)


func _oyun() -> SahteOyun:
	return kabuk.oyun as SahteOyun


## Sıradan turu 7'de yarım, menüde duran uygulama.
func _menude_ac() -> void:
	ac()
	kabuk.turlar.tarih_oku = func() -> Dictionary: return Gunluk.tarih(_bugun)
	if kabuk.akis.oynaniyor():
		_oyun().sayi = 7
		_iste([KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU])


func _iste(istekler: Array[KabukArayuzu.Istek]) -> void:
	for istek: KabukArayuzu.Istek in istekler:
		kabuk._on_istendi(istek)


func _yeniden_ac() -> void:
	bildir(NOTIFICATION_WM_CLOSE_REQUEST)
	kapat()
	_menude_ac()


func test_menuden_takvimle_acilir_ayni_gun_ayni_tohum() -> void:
	_menude_ac()
	await dokun("KABUK_GUNLUK")
	assert_eq(kabuk.akis.ustte(), KabukAkisi.Ekran.GUNLUK)
	await dokun("KABUK_GUNLUK_OYNA")
	assert_true(kabuk.akis.oynaniyor())
	assert_eq(_oyun().sayi, Gunluk.tohum(_bugun))
	assert_eq(_oyun().cagrilar[-2], "gunluk_baslat")


func test_siradan_ve_gunluk_yarim_tur_birbirini_silmez() -> void:
	_menude_ac()
	_iste([KabukArayuzu.Istek.GUNLUK, KabukArayuzu.Istek.GUNLUK_OYNA])
	_oyun().sayi = 40
	_yeniden_ac()
	assert_not_null(dugme("KABUK_DEVAM_ET"), "sıradan tur bekliyor")
	_iste([KabukArayuzu.Istek.OYNA])
	assert_eq(_oyun().sayi, 7)
	_oyun().sayi = 8
	_yeniden_ac()
	_iste([KabukArayuzu.Istek.GUNLUK])
	assert_not_null(dugme("KABUK_DEVAM_ET"), "günün turu bekliyor")
	_iste([KabukArayuzu.Istek.GUNLUK_OYNA])
	assert_eq(_oyun().sayi, 40)
	_iste([KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU, KabukArayuzu.Istek.OYNA])
	assert_eq(_oyun().sayi, 8)


func test_biten_gun_takvime_yazilir_kalicidir_yeniden_oynanir() -> void:
	_menude_ac()
	_iste([KabukArayuzu.Istek.GUNLUK, KabukArayuzu.Istek.GUNLUK_OYNA])
	_oyun().sayi = 0
	_oyun().tur_bitti.emit(12)
	_yeniden_ac()
	assert_eq(kabuk.turlar.gunluk.sonuclar, {_bugun: 12} as Dictionary[int, int])
	_iste([KabukArayuzu.Istek.GUNLUK])
	assert_not_null(dugme("KABUK_GUNLUK_YENIDEN"))
	_iste([KabukArayuzu.Istek.GUNLUK_OYNA])
	assert_eq(_oyun().sayi, Gunluk.tohum(_bugun))


## Gece yarısını geçen tur başladığı günündür; ertesi gün yeni bölüm vardır.
func test_gece_yarisini_gecen_tur_basladigi_gune_yazilir() -> void:
	_menude_ac()
	_iste([KabukArayuzu.Istek.GUNLUK, KabukArayuzu.Istek.GUNLUK_OYNA])
	_bugun += 1
	_oyun().sayi = 0
	_oyun().tur_bitti.emit(3)
	assert_true(kabuk.turlar.gunluk.oynandi(_bugun - 1))
	assert_false(kabuk.turlar.gunluk.oynandi(_bugun))
	_iste([KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU, KabukArayuzu.Istek.GUNLUK])
	assert_not_null(dugme("KABUK_GUNLUK_OYNA"))


## "Baştan başla" günü bırakmaz; oyunun kendi düğmesi bitmiş günden sıradan tura döner.
func test_yeni_tur_gunun_icinde_ayni_gun_bitince_siradan() -> void:
	_menude_ac()
	_iste([KabukArayuzu.Istek.GUNLUK, KabukArayuzu.Istek.GUNLUK_OYNA])
	_oyun().sayi = 40
	var bastan: Array[KabukArayuzu.Istek] = [
		KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.ONAY_ISTE, KabukArayuzu.Istek.ONAYLA
	]
	_iste(bastan)
	assert_eq(_oyun().sayi, Gunluk.tohum(_bugun))
	_oyun().sayi = 40
	_oyun().yeni_tur_iste()
	assert_eq(_oyun().sayi, Gunluk.tohum(_bugun))
	_oyun().sayi = 0
	_oyun().tur_bitti.emit(1)
	_oyun().yeni_tur_iste()
	assert_eq(_oyun().sayi, 7, "bekleyen sıradan tur")
	_oyun().yeni_tur_iste()
	assert_eq(_oyun().sayi, 1, "sıradan turda yenisi başlar")


func test_parca_kapaliyken_simgesi_ve_takvimi_yoktur() -> void:
	ProjectSettings.set_setting("oyun/parcalar", PackedStringArray(["titresim"]))
	_menude_ac()
	assert_null(dugme("KABUK_GUNLUK"))
	assert_null(kabuk._arayuz._takvim)


## 28 Mart 2027 pazardır, mart pazartesi başlar.
func test_takvim_gunleri_dogru_yere_dizer() -> void:
	_menude_ac()
	_iste([KabukArayuzu.Istek.GUNLUK])
	await wait_process_frames(3)
	var takvim: TakvimArkasi = kabuk._arayuz._takvim
	assert_gt(takvim.size.x, 200.0)
	var ilk: Rect2 = takvim.call("gun_kutusu", _bugun - 27)
	var bugun: Rect2 = takvim.call("gun_kutusu", _bugun)
	assert_eq(ilk, takvim.call("hucre", 0, 1) as Rect2)
	assert_eq(bugun, takvim.call("hucre", 6, 4) as Rect2)
	var uzun_ay: int = Gunluk.gun_no({"year": 2027, "month": 5, "day": 31})  # altı haftaya yayılır
	assert_eq(takvim.call("gun_kutusu", uzun_ay) as Rect2, takvim.call("hucre", 0, 6) as Rect2)
	var son: Rect2 = takvim.call("hucre", 6, 6)
	assert_true(Rect2(Vector2.ZERO, takvim.size).grow(0.1).encloses(son))
