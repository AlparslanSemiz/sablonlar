class_name Yerlesim
extends RefCounted
## Dikey (telefon) ve yatay (bilgisayar, Steam) düzen yalnız burada seçilir: taslağın boyu ve her
## parçanın yeri ekran boyutundan hesaplanır, başka dosya yön sormaz.

## Taslak birimi telefonda yaklaşık 1 dp'dir; yatayda da kısa kenara göre ölçeklenir ki yazı ve
## düğme küçülmesin.
const TASLAK: Vector2i = Vector2i(390, 844)
const PAY: float = 16.0
const BASLIK: float = 96.0
## Parmakla rahat basılsın diye 48'den küçük olmaz.
const DUGME: float = 64.0
const PANEL_EN: float = 280.0
## Kabuğun duraklat düğmesinin köşesi (dikeyde sağ üst, yatayda sol üst); oraya parça konmaz.
const KOSE: float = 76.0

var dikey: bool
var baslik: Rect2
var tahta: Rect2
var dugme: Rect2


static func taslak(pencere: Vector2i) -> Vector2i:
	return TASLAK if pencere.y >= pencere.x else Vector2i(TASLAK.y, TASLAK.x)


## `guvenli`: çentik ve sistem çubukları dışında kalan alan (ekran biriminde); boşsa bütün ekran.
static func sec(ekran: Vector2, guvenli: Rect2 = Rect2()) -> Yerlesim:
	var alan: Rect2 = guvenli if guvenli.has_area() else Rect2(Vector2.ZERO, ekran)
	var duzen: Yerlesim = Yerlesim.new()
	duzen.dikey = ekran.y >= ekran.x
	if duzen.dikey:
		duzen._dikey_kur(alan.size)
	else:
		duzen._yatay_kur(alan.size)
	duzen.baslik.position += alan.position
	duzen.tahta.position += alan.position
	duzen.dugme.position += alan.position
	return duzen


## Üstte başlık, ortada tahta, altta başparmağın yetiştiği düğme.
func _dikey_kur(ekran: Vector2) -> void:
	var kenar: float = minf(ekran.x - 2 * PAY, ekran.y - BASLIK - DUGME - 4 * PAY)
	var sol: float = (ekran.x - kenar) / 2
	var ust: float = (ekran.y - BASLIK - kenar - DUGME - 2 * PAY) / 2
	baslik = Rect2(sol, ust, kenar - KOSE, BASLIK)
	tahta = Rect2(sol, baslik.end.y + PAY, kenar, kenar)
	dugme = Rect2(sol, tahta.end.y + PAY, kenar, DUGME)


## Solda duraklat köşesi, başlık ve düğme, sağda ekran boyunca tahta.
func _yatay_kur(ekran: Vector2) -> void:
	var kenar: float = minf(ekran.y - 2 * PAY, ekran.x - PANEL_EN - 3 * PAY)
	var sol: float = (ekran.x - PANEL_EN - PAY - kenar) / 2
	var ust: float = (ekran.y - kenar) / 2
	baslik = Rect2(sol, ust + KOSE, PANEL_EN, BASLIK)
	tahta = Rect2(sol + PANEL_EN + PAY, ust, kenar, kenar)
	dugme = Rect2(sol, tahta.end.y - DUGME, PANEL_EN, DUGME)
