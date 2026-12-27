class_name Cihaz
extends RefCounted
## Kabuğun telefondan ve bilgisayardan okudukları.

## Android'in `ValueAnimator` sınıfı; başka sistemde boş. Test değiştirir.
static var animator_bul: Callable = func() -> Object:
	if not OS.has_feature("android"):
		return null
	return JavaClassWrapper.wrap("android.animation.ValueAnimator")


## Çentiksiz alan, piksel. Bilgisayarda ve webde pencerenin tamamı kullanılır (boş alan).
static func guvenli_alan() -> Rect2:
	return DisplayServer.get_display_safe_area() if OS.has_feature("mobile") else Rect2i()


## 1 dp'nin pikseli.
static func yogunluk() -> float:
	if OS.has_feature("mobile"):
		return DisplayServer.screen_get_dpi() / 160.0
	return DisplayServer.screen_get_dpi() / 96.0 if OS.has_feature("web") else 1.0


## "Hareketi azalt" sistemde açık mı. Godot 4.8 bunu Windows ve macOS'ta söyler; Android'de yalnız
## TalkBack gibi bir erişilebilirlik hizmeti açıkken, bu yüzden orada `animasyon`a da bakılır.
## iOS'ta söylemez (-1), oyuncu ayarı kendisi açar. Sistemin yazı boyu hiçbir yerde okunamaz.
static func az_hareket() -> bool:
	return animasyon() == 0 or DisplayServer.accessibility_should_reduce_animation() == 1


## Android'de sistem animasyonları: 1 açık, 0 kapalı ("Animasyonları kaldır" ya da süre ölçeği 0),
## -1 bilinmiyor (Android 8 öncesi ve öteki sistemler). İzin istemez.
static func animasyon() -> int:
	var animator: Object = animator_bul.call()
	if animator == null or not animator.call(&"has_java_method", &"areAnimatorsEnabled"):
		return -1
	return 1 if animator.call(&"areAnimatorsEnabled") else 0


## Deneme paketinin günlüğü için iki kaynağın ham cevabı.
static func hareket_ozeti() -> String:
	var motor: int = DisplayServer.accessibility_should_reduce_animation()
	return "motor=%d animasyon=%d" % [motor, animasyon()]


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
