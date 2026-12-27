class_name Cihaz
extends RefCounted
## Kabuğun telefondan ve bilgisayardan okudukları.


## Çentiksiz alan, piksel. Bilgisayarda ve webde pencerenin tamamı kullanılır (boş alan).
static func guvenli_alan() -> Rect2:
	return DisplayServer.get_display_safe_area() if OS.has_feature("mobile") else Rect2i()


## 1 dp'nin pikseli.
static func yogunluk() -> float:
	if OS.has_feature("mobile"):
		return DisplayServer.screen_get_dpi() / 160.0
	return DisplayServer.screen_get_dpi() / 96.0 if OS.has_feature("web") else 1.0


## "Hareketi azalt" sistemde açık mı. Godot 4.8 bunu Android, Windows ve macOS'ta söyler; iOS'ta
## söylemez (-1), orada oyuncu ayarı kendisi açar. Sistemin yazı boyu hiçbir yerde okunamaz.
static func az_hareket() -> bool:
	return DisplayServer.accessibility_should_reduce_animation() == 1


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
