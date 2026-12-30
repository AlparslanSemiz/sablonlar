class_name KabukMenusu
extends CenterContainer
## Ana menü: oyunun adı, tek büyük düğme, altında en çok üç küçük simge.

const OYNA: Vector2 = Vector2(260, 72)

var oyna: Button = Button.new()

var _liste: VBoxContainer = VBoxContainer.new()
var _ad: Label = Label.new()
var _simgeler: HBoxContainer = HBoxContainer.new()


func _init(oyun_adi: String) -> void:
	add_child(_liste)
	_ad.text = oyun_adi
	_ad.theme_type_variation = KabukTemasi.AD
	_ad.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_ad.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	oyna.theme_type_variation = KabukTemasi.BIRINCIL
	oyna.custom_minimum_size = OYNA
	oyna.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	oyna.add_theme_font_size_override("font_size", 26)
	_simgeler.alignment = BoxContainer.ALIGNMENT_CENTER
	_simgeler.add_theme_constant_override("separation", 20)
	for parca: Control in [_ad, oyna, _simgeler]:
		_liste.add_child(parca)


func simge_ekle(simge: SimgeDugmesi) -> void:
	_simgeler.add_child(simge)


func yerlestir(alan: Rect2, dikey: bool) -> void:
	KabukTemasi.otur(self, alan)
	_liste.custom_minimum_size.x = minf(KabukPaneli.DIKEY_EN, alan.size.x - 2 * KabukOlcek.KENAR)
	_liste.add_theme_constant_override("separation", 48 if dikey else 24)
