class_name Kapanis
extends RefCounted
## Betik kapanırken çalan ses, motorun çıkışında sızıntı hatası yazar; bitmesi beklenir.

## En çok bu kadar (ms); kopuk bir ses koşuyu sonsuza dek tutmasın.
const EN_COK: int = 5000


static func bekle(agac: SceneTree) -> void:
	var son: int = Time.get_ticks_msec() + EN_COK
	while KabukSesi.caliyor() and Time.get_ticks_msec() < son:
		await agac.process_frame
