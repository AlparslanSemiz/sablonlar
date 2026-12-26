class_name Yerlesim
extends RefCounted
## Dikey (telefon) ve yatay (bilgisayar, Steam) düzen yalnız burada seçilir: her parçanın yeri
## ekran boyutundan hesaplanır, başka dosya yön sormaz.

const PAY: float = 16.0
const BASLIK: float = 96.0
## Parmakla rahat basılsın diye 48'den küçük olmaz.
const DUGME: float = 64.0
const PANEL_EN: float = 320.0

var dikey: bool
var baslik: Rect2
var tahta: Rect2
var dugme: Rect2


static func sec(ekran: Vector2) -> Yerlesim:
	var duzen: Yerlesim = Yerlesim.new()
	duzen.dikey = ekran.y >= ekran.x
	if duzen.dikey:
		duzen._dikey_kur(ekran)
	else:
		duzen._yatay_kur(ekran)
	return duzen


## Üstte başlık, ortada tahta, altta başparmağın yetiştiği düğme.
func _dikey_kur(ekran: Vector2) -> void:
	var kenar: float = minf(ekran.x - 2 * PAY, ekran.y - BASLIK - DUGME - 4 * PAY)
	var sol: float = (ekran.x - kenar) / 2
	var ust: float = (ekran.y - BASLIK - kenar - DUGME - 2 * PAY) / 2
	baslik = Rect2(sol, ust, kenar, BASLIK)
	tahta = Rect2(sol, baslik.end.y + PAY, kenar, kenar)
	dugme = Rect2(sol, tahta.end.y + PAY, kenar, DUGME)


## Solda başlık ve düğme, sağda ekran boyunca tahta.
func _yatay_kur(ekran: Vector2) -> void:
	var kenar: float = minf(ekran.y - 2 * PAY, ekran.x - PANEL_EN - 3 * PAY)
	var sol: float = (ekran.x - PANEL_EN - PAY - kenar) / 2
	var ust: float = (ekran.y - kenar) / 2
	baslik = Rect2(sol, ust, PANEL_EN, BASLIK)
	tahta = Rect2(sol + PANEL_EN + PAY, ust, kenar, kenar)
	dugme = Rect2(sol, tahta.end.y - DUGME, PANEL_EN, DUGME)
