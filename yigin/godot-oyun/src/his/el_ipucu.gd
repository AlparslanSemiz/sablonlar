class_name ElIpucu
extends Node2D
## Sözsüz ipucu: tek noktada dokunan, yol verilince sürükleyen el. Az harekette elin kendisi
## gezinmez, varacağı yerde durur.

const TUR: float = 1.5
const UC: float = 17.0

## Boşsa kendi çizdiği el; doluysa parmak ucu resmin sol üstüdür.
var resim: Texture2D
var renk: Color = Color("fff6e0")
var cizgi: Color = Color("2b2233")

var _yol: PackedVector2Array = []
var _saat: float = 0.0
var _el: StyleBoxFlat = StyleBoxFlat.new()


func _ready() -> void:
	goster(_yol)


## Bir nokta: dokun. İki ya da daha çok: yol boyunca sürükle. Boşsa gizlenir.
func goster(yol: PackedVector2Array) -> void:
	_yol = yol
	_saat = 0.0
	visible = not yol.is_empty()
	set_process(visible)
	queue_redraw()


func gizle() -> void:
	goster([])


## Gösterilen yol, bu düğümün biriminde; gizliyken boş.
func yol() -> PackedVector2Array:
	return _yol


## Parmak ucunun şu anki yeri.
func uc() -> Vector2:
	if _yol.is_empty():
		return Vector2.ZERO
	if Ayarlar.gecerli.az_hareket:
		return _yol[-1]
	var oran: float = smoothstep(0.15, 0.75, _saat / TUR)
	if _yol.size() == 1:
		return _yol[0] + Vector2(0.0, UC * 0.8 * absf(cos(oran * PI)))
	var toplam: float = 0.0
	for sira: int in range(1, _yol.size()):
		toplam += _yol[sira].distance_to(_yol[sira - 1])
	var kalan: float = toplam * oran
	for sira: int in range(1, _yol.size()):
		var parca: float = _yol[sira].distance_to(_yol[sira - 1])
		if kalan <= parca:
			return _yol[sira - 1].move_toward(_yol[sira], kalan)
		kalan -= parca
	return _yol[-1]


func _process(gecen: float) -> void:
	_saat = fposmod(_saat + gecen, TUR)
	if not Ayarlar.gecerli.az_hareket:
		queue_redraw()


func _draw() -> void:
	if _yol.is_empty():
		return
	var yer: Vector2 = uc()
	if _yol.size() > 1:
		draw_line(_yol[0], yer, Color(renk, 0.45), UC * 0.8, true)
	draw_circle(_yol[0] if _yol.size() == 1 else yer, UC, Color(renk, 0.5), true, -1.0, true)
	if resim != null:
		draw_texture(resim, yer)
		return
	_kutu(Rect2(yer + Vector2(-7, 0), Vector2(14, 40)), 7)
	_kutu(Rect2(yer + Vector2(-9, 24), Vector2(36, 28)), 11)
	_kutu(Rect2(yer + Vector2(-5, 4), Vector2(10, 32)), 5, 0)


func _kutu(kutu: Rect2, yuvarlak: int, kenar: int = 2) -> void:
	_el.bg_color = renk
	_el.border_color = cizgi
	_el.set_border_width_all(kenar)
	_el.set_corner_radius_all(yuvarlak)
	_el.draw(get_canvas_item(), kutu)
