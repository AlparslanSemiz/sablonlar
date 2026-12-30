class_name KabukTemasi
extends RefCounted
## Paletten Godot teması kurar. Tür çeşitleri: BIRINCIL düğme, SIMGE düğmesi, BASLIK ve AD yazısı.

const BIRINCIL: StringName = &"KabukBirincil"
const SIMGE: StringName = &"KabukSimge"
const BASLIK: StringName = &"KabukBaslik"
const AD: StringName = &"KabukAd"
const PAY: int = 16
const KOSE: int = 14
## Düğmenin dibindeki kalın kenar; basılınca düğme bu kadar çöker.
const KALKIK: int = 4
const DUGME_PAYI: Vector2 = Vector2(PAY, 8)


static func kur(palet: KabukPaleti) -> Theme:
	var tema: Theme = Theme.new()
	tema.default_font = palet.yazi_tipi
	tema.default_font_size = 18
	tema.set_color("font_color", "Label", palet.yazi)
	var panel: StyleBoxFlat = kabartma(palet.panel, 20, 0, Vector2(PAY, PAY))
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


## Dibi kalın kutu. Çökünce (`kalkik` 0) yazı da iner: üst pay artar, alt pay azalır, boy değişmez.
static func kabartma(renk: Color, kose: int, kalkik: int, pay: Vector2) -> StyleBoxFlat:
	var kutu: StyleBoxFlat = StyleBoxFlat.new()
	kutu.bg_color = renk
	kutu.border_color = renk.darkened(0.35)
	kutu.border_width_bottom = kalkik
	kutu.set_corner_radius_all(kose)
	kutu.content_margin_left = pay.x
	kutu.content_margin_right = pay.x
	kutu.content_margin_top = pay.y - kalkik * 0.5
	kutu.content_margin_bottom = pay.y + kalkik * 0.5
	return kutu


## Kendi simgesini çizen düğmenin yazıyla aynı dikey kayması.
static func kayma(dugme: Button) -> Vector2:
	var basik: bool = dugme.get_draw_mode() in [Button.DRAW_PRESSED, Button.DRAW_HOVER_PRESSED]
	return Vector2.ZERO if basik else Vector2(0, -KALKIK * 0.5)


static func _cesit(tema: Theme, ad: StringName, taban: StringName, boy: int = 0) -> void:
	tema.set_type_variation(ad, taban)
	if boy > 0:
		tema.set_font_size("font_size", ad, boy)


static func _dugme(tema: Theme, tur: StringName, zemin: Color, yazi: Color) -> void:
	tema.set_stylebox("normal", tur, kabartma(zemin, KOSE, KALKIK, DUGME_PAYI))
	tema.set_stylebox("hover", tur, kabartma(zemin.lightened(0.06), KOSE, KALKIK, DUGME_PAYI))
	for hal: String in ["pressed", "hover_pressed"]:
		tema.set_stylebox(hal, tur, kabartma(zemin.darkened(0.25), KOSE, 0, DUGME_PAYI))
	var odak: StyleBoxFlat = kabartma(Color.TRANSPARENT, KOSE, 0, DUGME_PAYI)
	odak.draw_center = false
	odak.border_color = yazi
	odak.set_border_width_all(2)
	tema.set_stylebox("focus", tur, odak)
	for hal: String in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color"]:
		tema.set_color(hal, tur, yazi)
	tema.set_color("font_hover_pressed_color", tur, yazi)
