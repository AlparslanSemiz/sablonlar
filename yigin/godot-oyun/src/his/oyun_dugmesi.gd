class_name OyunDugmesi
extends Button
## Oyuncak düğme: dibinde kalın kenarı vardır, basılınca çöker, bırakılınca zıplar ve tıklar.
## `toggle_mode` açıksa seçili haliyle basılı kalır. Renkleri kabukla ortak paletten gelir.

const KALKIK: int = 6
const YUVARLAK: int = 14

var _zipla: JuiceeButtonPunchEffect = JuiceeButtonPunchEffect.new()


func _ready() -> void:
	_zipla.scale_factor = 1.1
	pressed.connect(_birakildi)


## `one_cikan` ekrandaki tek ana iştir; vurgu renginde durur.
func boya(palet: KabukPaleti, one_cikan: bool = false) -> void:
	focus_mode = Control.FOCUS_NONE
	var zemin: Color = palet.vurgu if one_cikan else palet.dugme
	var yazi: Color = palet.vurgu_yazisi if one_cikan else palet.yazi
	for ad: String in ["normal", "hover", "disabled"]:
		add_theme_stylebox_override(ad, _kutu(zemin, KALKIK))
	var basik: Color = palet.vurgu if toggle_mode else zemin.darkened(0.12)
	for ad: String in ["pressed", "hover_pressed"]:
		add_theme_stylebox_override(ad, _kutu(basik, 0))
	for ad: String in ["font_color", "font_hover_color", "font_pressed_color"]:
		add_theme_color_override(ad, yazi)
	add_theme_color_override("font_disabled_color", Color(yazi, 0.4))
	if toggle_mode:
		for ad: String in ["font_pressed_color", "font_hover_pressed_color"]:
			add_theme_color_override(ad, palet.vurgu_yazisi)


func _birakildi() -> void:
	KabukSesi.tikla()
	if not Ayarlar.gecerli.az_hareket:
		_zipla.apply(self)


func _kutu(renk: Color, kalkik: int) -> StyleBoxFlat:
	return KabukTemasi.kabartma(renk, YUVARLAK, kalkik, Vector2(KALKIK, KALKIK))
