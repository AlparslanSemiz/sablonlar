class_name KabukPaneli
extends CenterContainer
## Başlıklı panel: dikeyde alt alta, yatayda iki sütun düğme.

const DIKEY_EN: float = 340.0
const YATAY_EN: float = 560.0

var _govde: PanelContainer = PanelContainer.new()
var _liste: VBoxContainer = VBoxContainer.new()
var _baslik: Label
var _izgara: GridContainer = GridContainer.new()
var _acilis: JuiceePopInEffect = JuiceePopInEffect.new()


func _init(baslik: String, metin: String = "") -> void:
	add_child(_govde)
	_govde.add_child(_liste)
	_liste.add_theme_constant_override("separation", 12)
	_baslik = _yazi_ekle(baslik)
	_baslik.theme_type_variation = KabukTemasi.BASLIK
	if not metin.is_empty():
		_yazi_ekle(metin)
	_izgara.add_theme_constant_override("h_separation", 10)
	_izgara.add_theme_constant_override("v_separation", 10)
	_liste.add_child(_izgara)


func ekle(dugme: Button) -> void:
	dugme.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dugme.custom_minimum_size.y = KabukOlcek.HEDEF
	_izgara.add_child(dugme)


## Düğmelerin üstüne, düğme olmayan parça.
func uste_ekle(parca: Control) -> void:
	_liste.add_child(parca)
	_liste.move_child(parca, _izgara.get_index())


## Başlığın sağ ucuna küçük düğme; yer açmaz ki panel küçük ekranda uzamasın.
func basliga_ekle(simge: SimgeDugmesi) -> void:
	_baslik.add_child(simge)
	simge.set_anchors_preset(Control.PRESET_CENTER_RIGHT)
	simge.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	simge.grow_vertical = Control.GROW_DIRECTION_BOTH


func baslik_yaz(baslik: String) -> void:
	_baslik.text = baslik


## Küçükten büyüyerek açılır. Az harekette çağrılmaz: Juicee küçültmeyi değil şiddeti azaltır.
func zipla() -> void:
	_acilis.apply(self)


func yerlestir(alan: Rect2, dikey: bool) -> void:
	KabukTemasi.otur(self, alan)
	_izgara.columns = 1 if dikey else 2
	var en: float = DIKEY_EN if dikey else YATAY_EN
	_govde.custom_minimum_size.x = minf(en, alan.size.x - 2 * KabukOlcek.KENAR)


func _yazi_ekle(metin: String) -> Label:
	var yazi: Label = Label.new()
	yazi.text = metin
	yazi.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	yazi.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_liste.add_child(yazi)
	return yazi
