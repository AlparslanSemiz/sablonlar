class_name KareOzeti
extends RefCounted
## Kare sürelerinin özeti (milisaniye): ortalama, en kötü yüzde birin ortalaması, en uzun kare.

var _kareler: PackedFloat32Array = []
var _en_uzun: float
## En uzun karede ne oluyordu.
var _en_uzun_an: String


func ekle(ms: float, an: String = "") -> void:
	if ms > _en_uzun:
		_en_uzun = ms
		_en_uzun_an = an
	_kareler.append(ms)


func adet() -> int:
	return _kareler.size()


func ortalama() -> float:
	return _en_uzunlarin(_kareler.size())


## En uzun karelerin yüzde biri, en az bir kare.
func kotu() -> float:
	return _en_uzunlarin(ceili(_kareler.size() / 100.0))


func en_uzun() -> float:
	return _en_uzun


func metin() -> String:
	return (
		"orta=%.2fms kotu1=%.2fms enuzun=%.2fms kare=%d an=[%s]"
		% [ortalama(), kotu(), en_uzun(), adet(), _en_uzun_an]
	)


func _en_uzunlarin(kac: int) -> float:
	if _kareler.is_empty():
		return 0.0
	var sirali: PackedFloat32Array = _kareler.duplicate()
	sirali.sort()
	var toplam: float = 0.0
	for ms: float in sirali.slice(-kac):
		toplam += ms
	return toplam / kac
