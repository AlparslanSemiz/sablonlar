class_name Tane
extends RefCounted
## Uçan tek parça: ya hızı ve ağırlığıyla savrulur ya da `varis`a süzülür.

var yer: Vector2
var hiz: Vector2
var agirlik: float
var aci: float
var donus: float
var boy: float
var renk: Color
var resim: Texture2D
var omur: float
## Eksi başlayan yaş gecikmedir: parça henüz görünmez.
var yas: float
## Doluysa parça hızına bakmadan oraya kavisle gider.
var varis: Vector2 = Vector2.INF
var _bas: Vector2 = Vector2.INF


## Ömrü bittiyse `false`.
func ilerle(gecen: float) -> bool:
	yas += gecen
	if yas <= 0.0:
		return true
	aci += donus * gecen
	if varis != Vector2.INF:
		_suzul()
	else:
		hiz.y += agirlik * gecen
		yer += hiz * gecen
	return yas < omur


func gorunur() -> bool:
	return yas > 0.0


## Ömrün son üçte birinde solar.
func saydamlik() -> float:
	return clampf((1.0 - yas / omur) * 3.0, 0.0, 1.0)


## İlk hız kavisi verir, yolun sonunda etkisi biter.
func _suzul() -> void:
	if _bas == Vector2.INF:
		_bas = yer
	var oran: float = minf(yas / omur, 1.0)
	var kavis: Vector2 = hiz * omur * oran * (1.0 - oran)
	yer = _bas.lerp(varis, oran * oran) + kavis
