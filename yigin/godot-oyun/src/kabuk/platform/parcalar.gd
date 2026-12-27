class_name Parcalar
extends RefCounted
## `oyun.toml`daki seçmeli parçalar. Kapalı parçanın dosyası pakette yoktur; bu yüzden parça adıyla
## değil, buradan yüklenerek kullanılır.

const YOL: String = "res://src/parcalar/%s/%s.gd"


static func acik(ad: String) -> bool:
	var acik_olanlar: PackedStringArray = ProjectSettings.get_setting("oyun/parcalar", [])
	return ad in acik_olanlar


## Parçanın betiği; kapalıysa null.
static func yukle(ad: String) -> GDScript:
	return load(YOL % [ad, ad]) if acik(ad) else null


## Parçanın nesnesi; kapalıysa null.
static func ac(ad: String) -> RefCounted:
	var betik: GDScript = yukle(ad)
	return betik.new() if betik != null else null
