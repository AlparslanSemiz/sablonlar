class_name SahteMagaza
extends MagazaArkasi
## Testin mağazası: ödeme `ode` çağrılınca onaylanır, teslim edilenleri tutar.

var teslim: Array[String] = []
var istenen: Array[StringName] = []


func satin_al(urun_id: StringName) -> bool:
	istenen.append(urun_id)
	return true


## Eski alımları mağaza yeniden bildirir.
func geri_yukle() -> void:
	ode(&"reklamsiz", "eski-1")


func teslim_edildi(islem_id: String) -> void:
	teslim.append(islem_id)


func ode(urun_id: StringName, islem_id: String) -> void:
	satin_alindi.emit(urun_id, islem_id)
