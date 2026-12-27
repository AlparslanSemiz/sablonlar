class_name Sarsinti
extends RefCounted
## Küçük ekran sarsıntısı. Oyun her karede `ilerle`nin verdiği kaymayı parçasının yerine ekler;
## düzen değişse de yer kaymaz. Az harekette hiç oynamaz.

## Tam güçte en çok bu kadar birim kayar.
const EN_COK: Vector2 = Vector2(9.0, 7.0)
const SONME: float = 3.0
## Saniyede dönüş; iki eksen ayrı hızda ki kayma çizgi değil titreme olsun.
const HIZ: Vector2 = Vector2(90.0, 70.0)

var _guc: float
var _saat: float


## `guc` 0-1; üst üste gelenler toplanır, 1'i aşmaz.
func sars(guc: float) -> void:
	_guc = minf(_guc + guc, 1.0)


## Kare alınır: küçük vuruş hafif, büyük vuruş belirgin.
func ilerle(gecen: float) -> Vector2:
	_guc = maxf(_guc - gecen * SONME, 0.0)
	_saat += gecen
	if Ayarlar.gecerli.az_hareket:
		return Vector2.ZERO
	return Vector2(sin(_saat * HIZ.x), cos(_saat * HIZ.y)) * EN_COK * _guc * _guc
