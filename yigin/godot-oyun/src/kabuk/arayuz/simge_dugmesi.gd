class_name SimgeDugmesi
extends Button
## Yazısız küçük düğme; simgesini kendi çizer, adını ekran okuyucuya söyler.

enum Simge { DURAKLAT, AYARLAR, SES, GERI }

const KALINLIK: float = 3.0

var simge: Simge
## Çeviri anahtarı.
var ad: String
## Yalnız SES simgesinde: üstü çizili mi.
var kapali: bool = false:
	set(yeni):
		kapali = yeni
		queue_redraw()


func _init(simgesi: Simge, adi: String) -> void:
	simge = simgesi
	ad = adi
	theme_type_variation = KabukTemasi.SIMGE
	custom_minimum_size = Vector2.ONE * KabukOlcek.HEDEF
	accessibility_name = ad


func _draw() -> void:
	var renk: Color = get_theme_color("font_color")
	draw_set_transform(size / 2 + KabukTemasi.kayma(self))
	match simge:
		Simge.DURAKLAT:
			draw_rect(Rect2(-8, -9, 5, 18), renk)
			draw_rect(Rect2(3, -9, 5, 18), renk)
		Simge.GERI:
			draw_polyline([Vector2(4, -9), Vector2(-5, 0), Vector2(4, 9)], renk, KALINLIK, true)
		Simge.AYARLAR:
			_disli(renk)
		Simge.SES:
			_hoparlor(renk)


func _disli(renk: Color) -> void:
	for dis: int in 8:
		var yon: Vector2 = Vector2.from_angle(dis * TAU / 8)
		draw_line(yon * 7, yon * 12, renk, 4.0, true)
	draw_arc(Vector2.ZERO, 6.5, 0, TAU, 32, renk, 4.0, true)


func _hoparlor(renk: Color) -> void:
	var govde: PackedVector2Array = [
		Vector2(-11, -4), Vector2(-6, -4), Vector2(0, -10), Vector2(0, 10), Vector2(-6, 4)
	]
	govde.append(Vector2(-11, 4))
	draw_colored_polygon(govde, renk)
	if kapali:
		draw_line(Vector2(4, -5), Vector2(12, 5), renk, KALINLIK, true)
		draw_line(Vector2(12, -5), Vector2(4, 5), renk, KALINLIK, true)
	else:
		draw_arc(Vector2(1, 0), 5, -PI / 3, PI / 3, 12, renk, KALINLIK, true)
		draw_arc(Vector2(1, 0), 10, -PI / 3, PI / 3, 16, renk, KALINLIK, true)
