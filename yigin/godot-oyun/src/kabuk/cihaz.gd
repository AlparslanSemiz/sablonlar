class_name Cihaz
extends RefCounted
## Kabuğun telefondan ve bilgisayardan okudukları.

const ANIMASYON_AYARI: String = "animator_duration_scale"

## Android'e açılan kapılar; başka sistemde boş. Test değiştirir.
static var calisan_bul: Callable = func() -> Object:
	return (
		Engine.get_singleton("AndroidRuntime") if Engine.has_singleton("AndroidRuntime") else null
	)
static var ayarlar_bul: Callable = func() -> Object:
	return JavaClassWrapper.wrap("android.provider.Settings$Global")
## Son Java çağrısının istisnası; yoksa boş.
static var istisna_oku: Callable = func() -> Object: return JavaClassWrapper.get_exception()


## Çentiksiz alan, piksel. Bilgisayarda ve webde pencerenin tamamı kullanılır (boş alan).
static func guvenli_alan() -> Rect2:
	return DisplayServer.get_display_safe_area() if OS.has_feature("mobile") else Rect2i()


## 1 dp'nin pikseli.
static func yogunluk() -> float:
	if OS.has_feature("mobile"):
		return DisplayServer.screen_get_dpi() / 160.0
	return DisplayServer.screen_get_dpi() / 96.0 if OS.has_feature("web") else 1.0


## "Hareketi azalt" sistemde açık mı. Godot 4.8 bunu Windows ve macOS'ta söyler; Android'de yalnız
## TalkBack gibi bir erişilebilirlik hizmeti açıkken, bu yüzden orada animasyon ölçeğine de bakılır.
## Okunamayan ölçek hareketi azaltmaz. iOS'ta söylemez (-1), oyuncu ayarı kendisi açar.
## Sistemin yazı boyu hiçbir yerde okunamaz.
static func az_hareket() -> bool:
	return animasyon_kapali() or DisplayServer.accessibility_should_reduce_animation() == 1


## Yalnız gerçekten okunmuş 0 "kapalı"dır; boş, sayı olmayan ve NaN değildir.
static func animasyon_kapali() -> bool:
	var olcek: Variant = animasyon_olcegi()
	return olcek is float and olcek == 0.0


## Android'in animasyon süresi ölçeği (ayarlanmamışsa 1.0); okunamazsa boş. İzin istemez.
static func animasyon_olcegi() -> Variant:
	var calisan: Object = calisan_bul.call()
	if calisan == null:
		return null
	var baglam: Object = calisan.call(&"getApplicationContext")
	if baglam == null:
		return null
	var cozucu: Object = baglam.call(&"getContentResolver")
	var ayarlar: Object = ayarlar_bul.call()
	if cozucu == null or ayarlar == null:
		return null
	var olcek: Variant = ayarlar.call(&"getFloat", cozucu, ANIMASYON_AYARI, 1.0)
	# İstisna atan çağrı da 0 döndürür.
	var istisna: Object = istisna_oku.call()
	return olcek if istisna == null else null


## Deneme paketinin günlüğü için iki kaynağın ham cevabı.
static func hareket_ozeti() -> String:
	var olcek: Variant = animasyon_olcegi()
	var yazi: String = "yok" if olcek == null else str(olcek)
	return "motor=%d olcek=%s" % [DisplayServer.accessibility_should_reduce_animation(), yazi]


## Oyuncunun bize gönderebileceği metin: sürüm, sistem, ekran boyu, dil ve son hatalar. Cihaz adı,
## kimlik ve tarih yoktur.
static func sorun_metni(pencere: Vector2i, dil: String, hatalar: String) -> String:
	var ust: Array = [
		ProjectSettings.get_setting("application/config/name"),
		ProjectSettings.get_setting("application/config/version"),
		OS.get_name(),
		OS.get_version(),
	]
	ust.append_array([pencere.x, pencere.y, dil, hatalar])
	return "%s %s, %s %s, %dx%d, %s\n%s" % ust


## Web sayfası kendini kapatamaz.
static func cik() -> void:
	var agac: SceneTree = Engine.get_main_loop()
	if not OS.has_feature("web"):
		agac.quit()
