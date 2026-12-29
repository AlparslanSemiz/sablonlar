class_name EsZar
extends RefCounted
## Web oyunlarının tohumlu üreteci (mulberry32), bit bit aynısı: aynı tohum iki yerde aynı turu
## kurar. Motorun kendi üreteci bu yüzden kullanılmaz.

const MASKE: int = 0xFFFFFFFF
const ADIM: int = 0x6D2B79F5
const BOLEN: float = 4294967296.0

var _hal: int


func _init(tohum: int) -> void:
	_hal = tohum & MASKE


## 0 dahil, 1 hariç.
func sonraki() -> float:
	_hal = (_hal + ADIM) & MASKE
	var sayi: int = _carp(_hal ^ (_hal >> 15), 1 | _hal)
	sayi ^= (sayi + _carp(sayi ^ (sayi >> 7), 61 | sayi)) & MASKE
	return (sayi ^ (sayi >> 14)) / BOLEN


## Webdeki `Math.floor(zar() * ust)`: 0 dahil, `ust` hariç.
func tam(ust: int) -> int:
	return int(sonraki() * ust)


## Yarım turu kaydetmek için: `EsZar.new(zar.hal())` kaldığı yerden sürer.
func hal() -> int:
	return _hal


## JavaScript'in `Math.imul`ü: çarpımın alt 32 biti.
static func _carp(a: int, b: int) -> int:
	return (a * b) & MASKE
