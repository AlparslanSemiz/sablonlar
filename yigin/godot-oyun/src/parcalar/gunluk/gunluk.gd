extends TakvimArkasi
## Sakin takvim: bu ay, oynanan günler dolu, bugün çerçeveli. Kaçan gün işaretlenmez, seri ya da
## uyarı gösterilmez. Dokunulmaz, yalnız bakılır.

const TABLO: Dictionary[String, Dictionary] = {
	"GUNLUK_AY_1": {"tr": "Ocak", "en": "January"},
	"GUNLUK_AY_2": {"tr": "Şubat", "en": "February"},
	"GUNLUK_AY_3": {"tr": "Mart", "en": "March"},
	"GUNLUK_AY_4": {"tr": "Nisan", "en": "April"},
	"GUNLUK_AY_5": {"tr": "Mayıs", "en": "May"},
	"GUNLUK_AY_6": {"tr": "Haziran", "en": "June"},
	"GUNLUK_AY_7": {"tr": "Temmuz", "en": "July"},
	"GUNLUK_AY_8": {"tr": "Ağustos", "en": "August"},
	"GUNLUK_AY_9": {"tr": "Eylül", "en": "September"},
	"GUNLUK_AY_10": {"tr": "Ekim", "en": "October"},
	"GUNLUK_AY_11": {"tr": "Kasım", "en": "November"},
	"GUNLUK_AY_12": {"tr": "Aralık", "en": "December"},
	"GUNLUK_GUN_1": {"tr": "Pt", "en": "Mo"},
	"GUNLUK_GUN_2": {"tr": "Sa", "en": "Tu"},
	"GUNLUK_GUN_3": {"tr": "Ça", "en": "We"},
	"GUNLUK_GUN_4": {"tr": "Pe", "en": "Th"},
	"GUNLUK_GUN_5": {"tr": "Cu", "en": "Fr"},
	"GUNLUK_GUN_6": {"tr": "Ct", "en": "Sa"},
	"GUNLUK_GUN_7": {"tr": "Pz", "en": "Su"},
}
## Gün adları bir satır, ay en çok altı hafta.
const SATIR: int = 7
const DIKEY_SATIR: float = 34.0
const YATAY_SATIR: float = 25.0
const YAZI: int = 14

var _gunluk: Gunluk
var _bugun: int


func _init() -> void:
	Ceviri.ekle(TABLO)
	diz(true)


func goster(gunluk: Gunluk, bugun: int) -> String:
	_gunluk = gunluk
	_bugun = bugun
	queue_redraw()
	var tarih: Dictionary = Gunluk.tarih(bugun)
	return "%s %d" % [tr("GUNLUK_AY_%d" % tarih["month"]), tarih["year"]]


func diz(dikey: bool) -> void:
	custom_minimum_size.y = SATIR * (DIKEY_SATIR if dikey else YATAY_SATIR)


## `sutun` 0 pazartesi; `satir` 0 gün adlarıdır.
func hucre(sutun: int, satir: int) -> Rect2:
	var boy: Vector2 = size / Vector2(Gunluk.HAFTA, SATIR)
	return Rect2(boy * Vector2(sutun, satir), boy)


## Günün takvimdeki kutusu.
func gun_kutusu(gun: int) -> Rect2:
	var ilk: int = Gunluk.ay(gun)[0]
	var sira: int = gun - ilk + Gunluk.hafta_gunu(ilk)
	return hucre(sira % Gunluk.HAFTA, 1 + floori(sira / float(Gunluk.HAFTA)))


func _draw() -> void:
	if _gunluk == null:
		return
	var renk: Color = get_theme_color("font_color", "Label")
	for sutun: int in Gunluk.HAFTA:
		_yaz(hucre(sutun, 0), tr("GUNLUK_GUN_%d" % (sutun + 1)), Color(renk, 0.7))
	var gunler: PackedInt32Array = Gunluk.ay(_bugun)
	for sira: int in gunler.size():
		var gun: int = gunler[sira]
		var kutu: Rect2 = gun_kutusu(gun)
		var daire: float = minf(kutu.size.x, kutu.size.y) / 2 - 1
		var dolu: bool = _gunluk.oynandi(gun)
		if dolu:
			draw_circle(kutu.get_center(), daire, renk, true, -1.0, true)
		elif gun == _bugun:
			draw_circle(kutu.get_center(), daire, renk, false, 2.0, true)
		var panel: StyleBoxFlat = get_theme_stylebox("panel", "PanelContainer")
		var yazi: Color = panel.bg_color if dolu else Color(renk, 0.6 if gun > _bugun else 1.0)
		_yaz(kutu, str(sira + 1), yazi)


func _yaz(kutu: Rect2, yazi: String, renk: Color) -> void:
	var tip: Font = get_theme_font("font", "Label")
	var taban: float = (kutu.size.y + tip.get_ascent(YAZI) - tip.get_descent(YAZI)) / 2
	var yer: Vector2 = kutu.position + Vector2(0, taban)
	draw_string(tip, yer, yazi, HORIZONTAL_ALIGNMENT_CENTER, kutu.size.x, YAZI, renk)
