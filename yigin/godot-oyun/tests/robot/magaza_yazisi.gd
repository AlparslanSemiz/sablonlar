class_name MagazaYazisi
extends CanvasLayer
## Mağaza karesinin başlığı ve öne çıkan görselin resmi: hepsi oyunun üstüne, pencere pikselinde.

const KATMAN: int = Kabuk.KATMAN + 1
const EN_KUCUK: int = 12
const OLCEK: int = 100
## Kısa yazı kutuyu doldurmasın: harf en çok kutunun bu kadarı.
const EN_BUYUK: float = 0.42
const PAY: float = 0.06

var _palet: KabukPaleti
var _yazi: Label = Label.new()


func _init(palet: KabukPaleti) -> void:
	_palet = palet
	layer = KATMAN
	var tip: FontVariation = FontVariation.new()
	tip.base_font = palet.yazi_tipi if palet.yazi_tipi != null else ThemeDB.fallback_font
	tip.variation_embolden = 0.9
	_yazi.add_theme_font_override("font", tip)
	_yazi.add_theme_color_override("font_color", palet.yazi)
	if palet.store_title != null:
		_style_title(palet.store_title)
	_yazi.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_yazi.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	_yazi.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	add_child(_yazi)


func _style_title(style: LabelSettings) -> void:
	if style.font != null:
		_yazi.add_theme_font_override("font", style.font)
	_yazi.add_theme_color_override("font_color", style.font_color)
	_yazi.add_theme_color_override("font_outline_color", style.outline_color)
	_yazi.add_theme_constant_override("outline_size", style.outline_size)


## Kutuya sığan en büyük boyla, bir ya da iki satır; sığmayan yazıda `false`.
func yaz(metin: String, kutu: Rect2) -> bool:
	var ic: Rect2 = kutu.grow_individual(
		-kutu.size.x * PAY, -kutu.size.y * 0.1, -kutu.size.x * PAY, 0
	)
	var tip: Font = _yazi.get_theme_font("font")
	var en_iyi: int = 0
	var en: float = 0
	for aday: String in satirlamalar(metin):
		var olcu: Vector2 = tip.get_multiline_string_size(aday, 0, -1, OLCEK)
		var boy: int = _boy(olcu, ic.size)
		# Aynı boyda satırları dengeli (dar) olan bölünme; tek satır yetiyorsa bölünmez.
		if boy > en_iyi or (boy == en_iyi and "\n" in _yazi.text and olcu.x < en):
			en_iyi = boy
			en = olcu.x
			_yazi.text = aday
	_yazi.add_theme_font_size_override("font_size", maxi(en_iyi, EN_KUCUK))
	_yerine_koy(_yazi, ic)
	return en_iyi >= EN_KUCUK


## Yazının kendisi ve her boşluktan ikiye bölünmüş hali; satırları dengeli olan en büyük sığar.
static func satirlamalar(metin: String) -> PackedStringArray:
	var adaylar: PackedStringArray = [metin]
	if "\n" in metin:
		return adaylar  # satırı oyun seçmiş
	var kelimeler: PackedStringArray = metin.split(" ", false)
	for bol: int in range(1, kelimeler.size()):
		adaylar.append(" ".join(kelimeler.slice(0, bol)) + "\n" + " ".join(kelimeler.slice(bol)))
	return adaylar


## 1024x500: solda ad, sağda oyunun gerçek karesinden kesilen parça, hafif eğik ve taşan.
func kapak(ad: String, kesit: Image, pencere: Vector2) -> bool:
	var zemin: TextureRect = TextureRect.new()
	var gecis: GradientTexture2D = GradientTexture2D.new()
	gecis.gradient = _palet.store_background
	if gecis.gradient == null:
		gecis.gradient = Gradient.new()
		gecis.gradient.colors = [_palet.dugme, _palet.panel.darkened(0.35)]
	gecis.fill_to = Vector2(1, 1)
	zemin.texture = gecis
	_one_koy(zemin, Rect2(Vector2.ZERO, pencere))
	kesit.generate_mipmaps()
	var resim: TextureRect = TextureRect.new()
	resim.texture = ImageTexture.create_from_image(kesit)
	resim.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	resim.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	var boy: Vector2 = Vector2(kesit.get_size()) * (pencere.y * 1.12 / kesit.get_height())
	_one_koy(resim, Rect2(Vector2(pencere.x * 0.76, pencere.y * 0.5) - boy / 2, boy))
	resim.pivot_offset = resim.size / 2
	resim.rotation = -0.07
	return yaz(ad, Rect2(0, pencere.y * 0.2, pencere.x * 0.5, pencere.y * 0.6))


## `olcu`: OLCEK boyundaki yazının kapladığı yer.
func _boy(olcu: Vector2, kutu: Vector2) -> int:
	var oran: float = minf(kutu.x / olcu.x, kutu.y / olcu.y)
	return int(minf(OLCEK * oran, kutu.y * EN_BUYUK))


func _one_koy(parca: Control, kutu: Rect2) -> void:
	add_child(parca)
	move_child(_yazi, -1)
	_yerine_koy(parca, kutu)


## Oyun penceresinin taslağı ne olursa olsun `kutu` pikseldir.
func _yerine_koy(parca: Control, kutu: Rect2) -> void:
	var ekrandan: Transform2D = get_viewport().get_screen_transform().affine_inverse()
	parca.position = ekrandan * kutu.position
	parca.scale = ekrandan.get_scale()
	parca.size = kutu.size
