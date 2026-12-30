class_name Sahiplik
extends RefCounted
## Hangi mağaza işlemi hangi ürünü verdi. Aynı işlem ikinci kez ürün vermez.

var _islemler: Dictionary[String, String] = {}


## İşlem ilk kez geldiyse `true`. Kimliği olmayan işlem tanınamaz, sayılmaz.
func isle(urun_id: String, islem_id: String) -> bool:
	if islem_id.is_empty() or islendi_mi(islem_id):
		return false
	_islemler[islem_id] = urun_id
	return true


func islendi_mi(islem_id: String) -> bool:
	return islem_id in _islemler


func geri_al(islem_id: String) -> void:
	_islemler.erase(islem_id)


func sahip_mi(urun_id: String) -> bool:
	return urun_id in _islemler.values()


func sozluk() -> Dictionary:
	return {"islemler": _islemler.duplicate()}


## Kayıttan; yanlış türdeki satır atlanır.
func yukle(veri: Dictionary) -> void:
	if not veri.get("islemler") is Dictionary:
		return
	var islemler: Dictionary = veri["islemler"]
	for islem_id: Variant in islemler:
		if islem_id is String and islemler[islem_id] is String:
			_islemler[islem_id] = islemler[islem_id]
