class_name OrnekCekirdek
extends WebCekirdegi
## Örnek: `tests/veri/ornek_cekirdek.mjs`in Godot karşılığı. Kendi oyununda sil; yerine kural
## sınıfını saran bir `WebCekirdegi` yaz.

var _zar: EsZar
var _yiginlar: PackedInt32Array = []
var _puan: int = 0
var _yedek: int = 6


func _init(tohum: int) -> void:
	_zar = EsZar.new(tohum)
	for _sira: int in 4:
		_yiginlar.append(1 + _zar.tam(5))


func hamleler() -> Array:
	var sonuc: Array = []
	for yer: int in _yiginlar.size():
		for adet: int in range(1, mini(3, _yiginlar[yer]) + 1):
			sonuc.append([yer, adet])
	return sonuc


func oyna(hamle: Variant) -> bool:
	var cift: Array = hamle
	var yer: int = cift[0]
	var adet: int = cift[1]
	if [yer, adet] not in hamleler():
		return false
	_yiginlar[yer] -= adet
	_puan += adet * adet
	if _yiginlar[yer] == 0 and _yedek > 0:
		_yedek -= 1
		_yiginlar[yer] = 1 + _zar.tam(5)
	return true


func bitti() -> bool:
	return hamleler().is_empty()


func ozet() -> Dictionary:
	return {"yiginlar": _yiginlar, "puan": _puan, "yedek": _yedek}
