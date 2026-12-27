class_name ReklamArkasi
extends RefCounted
## Reklam eklentisini saran parçanın tabanı; kendisi boştur. Parça `src/parcalar/reklam/reklam.gd`
## bunu genişletir. Onay ve yaş ayarı parçanın içinde kalır.
## Hiçbir işlev beklemez: sonuç sonra sinyalle gelir.

@warning_ignore("unused_signal")  # parça yayar, Gelir dinler
signal odul_kazanildi(yer: StringName)


## Ödüllü reklam şimdi gösterilebilir.
func hazir_mi() -> bool:
	return false


## Gösterim başladıysa `true`.
func odullu_goster(_yer: StringName) -> bool:
	return false


func gecis_goster(_yer: StringName) -> void:
	pass
