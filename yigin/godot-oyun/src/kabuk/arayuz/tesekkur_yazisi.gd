class_name TesekkurYazisi
extends ScrollContainer
## Parmakla kayan teşekkür ve lisans metni: önce oyununki (`KabukOyunu.tesekkurler`), ardından
## motorun ve pakete giren eklentilerin. MIT ve benzerleri metnin kopyayla gitmesini ister.

const EKLENTILER: String = "res://addons"
const LISANS_ADLARI: Array[String] = ["LICENSE", "LICENSE.md", "LICENSE.txt"]
const YAZI_BOYU: int = 15
## Panelin başlığına, düğmesine ve paylarına kalan boy.
const PANEL_PAYI: float = 170.0
const EN_BOY: float = 460.0

var _yazi: RichTextLabel = RichTextLabel.new()


func _init() -> void:
	horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_yazi.fit_content = true
	_yazi.mouse_filter = Control.MOUSE_FILTER_PASS
	_yazi.auto_translate_mode = Node.AUTO_TRANSLATE_MODE_DISABLED
	_yazi.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_yazi.add_theme_font_size_override("normal_font_size", YAZI_BOYU)
	add_child(_yazi)


func yaz(oyunun: String) -> void:
	_yazi.text = metin(oyunun)


func diz(alan_boyu: float) -> void:
	custom_minimum_size.y = minf(alan_boyu - PANEL_PAYI, EN_BOY)


static func metin(oyunun: String) -> String:
	var parcalar: PackedStringArray = []
	if not oyunun.is_empty():
		parcalar.append(oyunun)
	parcalar.append("Godot Engine\n" + Engine.get_license_text().strip_edges())
	for eklenti: String in DirAccess.get_directories_at(EKLENTILER):
		for ad: String in LISANS_ADLARI:
			var yol: String = EKLENTILER.path_join(eklenti).path_join(ad)
			if FileAccess.file_exists(yol):
				var lisans: String = FileAccess.get_file_as_string(yol).strip_edges()
				parcalar.append(eklenti.capitalize() + "\n" + lisans)
	return "\n\n".join(parcalar)
