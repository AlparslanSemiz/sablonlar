class_name KabukTemasi
extends RefCounted
## Paletten Godot teması kurar. Tür çeşitleri: BIRINCIL düğme, SIMGE düğmesi, BASLIK ve AD yazısı.

const BIRINCIL: StringName = &"KabukBirincil"
const SIMGE: StringName = &"KabukSimge"
const BASLIK: StringName = &"KabukBaslik"
const AD: StringName = &"KabukAd"
const PAY: int = 16


static func kur(palet: KabukPaleti) -> Theme:
	var tema: Theme = Theme.new()
	tema.default_font = palet.yazi_tipi
	tema.default_font_size = 18
	tema.set_color("font_color", "Label", palet.yazi)
	var panel: StyleBoxFlat = _kutu(palet.panel, 20)
	panel.set_content_margin_all(PAY)
	tema.set_stylebox("panel", "PanelContainer", panel)
	_dugme(tema, &"Button", palet.dugme, palet.yazi)
	_cesit(tema, BIRINCIL, &"Button")
	_dugme(tema, BIRINCIL, palet.vurgu, palet.vurgu_yazisi)
	_cesit(tema, SIMGE, &"Button")
	_dugme(tema, SIMGE, Color(palet.dugme, 0.85), palet.yazi)
	_cesit(tema, BASLIK, &"Label", 22)
	_cesit(tema, AD, &"Label", 34)
	return tema


## `size` değil kenarlar verilir: yazı sarılmadan önceki büyük boy kalıcı olmasın.
static func otur(parca: Control, kutu: Rect2) -> void:
	parca.offset_left = kutu.position.x
	parca.offset_top = kutu.position.y
	parca.offset_right = kutu.end.x
	parca.offset_bottom = kutu.end.y


static func _cesit(tema: Theme, ad: StringName, taban: StringName, boy: int = 0) -> void:
	tema.set_type_variation(ad, taban)
	if boy > 0:
		tema.set_font_size("font_size", ad, boy)


static func _dugme(tema: Theme, tur: StringName, zemin: Color, yazi: Color) -> void:
	tema.set_stylebox("normal", tur, _kutu(zemin, 14))
	tema.set_stylebox("hover", tur, _kutu(zemin.lightened(0.06), 14))
	tema.set_stylebox("pressed", tur, _kutu(zemin.darkened(0.25), 14))
	tema.set_stylebox("hover_pressed", tur, _kutu(zemin.darkened(0.25), 14))
	var odak: StyleBoxFlat = _kutu(Color.TRANSPARENT, 14)
	odak.draw_center = false
	odak.border_color = yazi
	odak.set_border_width_all(2)
	tema.set_stylebox("focus", tur, odak)
	for hal: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		tema.set_color(hal, tur, yazi)
	tema.set_color("font_hover_pressed_color", tur, yazi)


static func _kutu(renk: Color, kose: int) -> StyleBoxFlat:
	var kutu: StyleBoxFlat = StyleBoxFlat.new()
	kutu.bg_color = renk
	kutu.set_corner_radius_all(kose)
	kutu.set_content_margin_all(PAY)
	kutu.content_margin_top = 8
	kutu.content_margin_bottom = 8
	return kutu
