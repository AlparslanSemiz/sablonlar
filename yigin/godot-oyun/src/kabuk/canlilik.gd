class_name Canlilik
extends RefCounted
## Oyuncunun ayarını Juicee'ye taşır: az harekette efektler dörtte bire iner, ekran sarsılmaz;
## titreşim kapalıysa oyun kolu da titremez.


static func uygula(ayarlar: Ayarlar) -> void:
	JuiceeEffect.accessibility.reduced_motion = ayarlar.az_hareket
	JuiceeEffect.accessibility.no_screenshake = ayarlar.az_hareket
	JuiceeEffect.accessibility.no_haptics = not ayarlar.titresim
