class_name AyarSatiri
extends Button
## Ayar satırı: solda ad, sağda aç-kapa anahtarı ya da değer (dil). Bütün satır basılır.

const ANAHTAR: Vector2 = Vector2(46, 26)

## Ayarlar'daki ad.
var ayar: String
var _deger: Label = Label.new()
var _acik: bool = false


func _init(ayar_adi: String, metin: String) -> void:
	ayar = ayar_adi
	text = metin
	alignment = HORIZONTAL_ALIGNMENT_LEFT
	custom_minimum_size.y = KabukOlcek.HEDEF
	_deger.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	_deger.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	_deger.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_deger.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_deger.offset_right = -KabukTemasi.PAY
	_deger.offset_bottom = -KabukTemasi.KALKIK
	add_child(_deger)


func ac(acik: bool) -> void:
	_acik = acik
	accessibility_description = "✓" if acik else "✗"
	queue_redraw()


func deger_yaz(deger: String) -> void:
	_deger.text = deger
	accessibility_description = deger


## Sağdaki parçanın genişliği; satırın adıyla çakışmadığı testte sınanır.
func sag_en() -> float:
	return ANAHTAR.x if _deger.text.is_empty() else _deger.get_minimum_size().x


func _draw() -> void:
	if not _deger.text.is_empty():
		return
	var kutu: Rect2 = Rect2(
		Vector2(size.x - ANAHTAR.x - KabukTemasi.PAY, (size.y - ANAHTAR.y) / 2), ANAHTAR
	)
	kutu.position += KabukTemasi.kayma(self)
	var renk: Color = get_theme_color("font_color")
	var zemin: StyleBoxFlat = StyleBoxFlat.new()
	zemin.set_corner_radius_all(int(ANAHTAR.y / 2))
	zemin.set_border_width_all(2)
	zemin.border_color = renk
	zemin.bg_color = renk if _acik else Color.TRANSPARENT
	draw_style_box(zemin, kutu)
	var yaricap: float = ANAHTAR.y / 2
	var x: float = kutu.end.x - yaricap if _acik else kutu.position.x + yaricap
	var dolgu: StyleBoxFlat = get_theme_stylebox("normal") as StyleBoxFlat
	var topuz: Color = dolgu.bg_color if _acik and dolgu != null else renk
	draw_circle(Vector2(x, kutu.get_center().y), yaricap - 6, topuz, true, -1.0, true)
