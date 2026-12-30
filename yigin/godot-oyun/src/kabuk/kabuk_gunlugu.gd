class_name KabukGunlugu
extends RefCounted
## Kabuğu telefonda sınamak için logcat'te okunan satırlar; hepsi `KABUK ` ile başlar.
## Yalnız deneme paketinde yazar: yayın paketinde `OS.is_debug_build()` yanlıştır.

const ON_EK: String = "KABUK "

## Test ikisini de değiştirir.
var acik: bool = OS.is_debug_build()
var yazici: Callable = func(satir: String) -> void: print(satir)


## `tur`: surdu, yeni, yok ya da reddedildi. Özet, arkaya geçerken yazılanla aynıysa tur aynıdır.
func acilis(tur: String, durum: Dictionary, ekran: KabukAkisi.Ekran, dil: String) -> void:
	if acik:
		_yaz("acilis tur=%s ozet=%s ekran=%s dil=%s" % [tur, ozet(durum), _ad(ekran), dil])


## `cihaz`: sistemin iki kaynaktan okunan cevabı (`Cihaz.hareket_ozeti`).
func hareket(cihaz: String, ayarlar: Ayarlar) -> void:
	if acik:
		var durum: Array = [cihaz, int(ayarlar.hareket_secildi), int(ayarlar.az_hareket)]
		_yaz("hareket %s secildi=%d az=%d" % durum)


func geri(once: KabukAkisi.Ekran, sonra: KabukAkisi.Ekran, cikar: bool) -> void:
	if acik:
		_yaz("geri %s>%s" % [_ad(once), "CIKIS" if cikar else _ad(sonra)])


## `olay`: odak (üstüne pencere ya da arama geldi) ya da durdu (arkaya geçti).
func arkaplan(olay: String, ekran: KabukAkisi.Ekran, yazildi: bool, durum: Dictionary) -> void:
	if acik:
		var kayit: String = "tamam" if yazildi else "OLMADI"
		_yaz("arkaplan olay=%s ekran=%s kayit=%s ozet=%s" % [olay, _ad(ekran), kayit, ozet(durum)])


## Hamleden sonraki kayıt; `sure` ana iş parçacığında geçen milisaniyedir, disk arkada yazılır.
func hamle(yazildi: bool, sure: float, ozeti: String) -> void:
	if acik:
		var kayit: String = "tamam" if yazildi else "OLMADI"
		_yaz("hamle kayit=%s sure=%.1fms ozet=%s" % [kayit, sure, ozeti])


## `yazi`: yeni dilde bir düğmenin yazısı.
func dil(once: String, sonra: String, yazi: String) -> void:
	if acik:
		_yaz("dil %s>%s yazi=%s" % [once, sonra, yazi])


## Paylar pencere pikseli: çentik ve sistem çubukları için bırakılan yer.
func centik(pencere: Vector2, guvenli: Rect2, birim: float) -> void:
	if not acik:
		return
	var kutu: Rect2 = guvenli if guvenli.has_area() else Rect2(Vector2.ZERO, pencere)
	var son: Vector2 = pencere - kutu.end
	var pay: Array[float] = [kutu.position.x, kutu.position.y, son.x, son.y]
	var olculer: Array = [pencere.x, pencere.y]
	olculer.append_array(pay)
	olculer.append(birim)
	_yaz("centik pencere=%dx%d sol=%d ust=%d sag=%d alt=%d birim=%.2f" % olculer)


func _yaz(satir: String) -> void:
	yazici.call(ON_EK + satir)


func _ad(ekran: KabukAkisi.Ekran) -> String:
	return KabukAkisi.Ekran.find_key(ekran)


## Sürdürülecek tur yoksa "yok"; günlük kapalıyken hesaplanmaz.
func ozet(durum: Dictionary) -> String:
	if not acik:
		return ""
	return "yok" if durum.is_empty() else var_to_str(durum).md5_text().left(8)
