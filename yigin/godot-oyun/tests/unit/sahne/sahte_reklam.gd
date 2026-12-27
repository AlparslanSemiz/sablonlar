class_name SahteReklam
extends ReklamArkasi
## Testin reklamı: yüklüyse gösterir, ödülü `izlendi` çağrılınca verir.

var yuklu: bool = true
var gosterilen: Array[StringName] = []


func hazir_mi() -> bool:
	return yuklu


func odullu_goster(yer: StringName) -> bool:
	gosterilen.append(yer)
	return true


func gecis_goster(yer: StringName) -> void:
	gosterilen.append(yer)


func izlendi(yer: StringName) -> void:
	odul_kazanildi.emit(yer)
