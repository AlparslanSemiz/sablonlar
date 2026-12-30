extends SceneTree
## Kabuğun bütün ekranlarını iki dilde çeker: <klasör>/<ad>-<dil>-<ekran>.png
## godot -s tests/robot/kabuk_goruntu.gd -- <klasör>/<ad> <yoğunluk> <en> <boy>

const TOHUM: int = 7
const YOL: String = "user://deneme/goruntu.kbk"
## Ekran adı → oraya götüren istekler; her ekrandan sonra oyuna dönülür.
const EKRANLAR: Dictionary[String, Array] = {
	"oyun": [],
	"duraklat": [KabukArayuzu.Istek.DURAKLAT],
	"onay": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.ONAY_ISTE],
	"ayarlar": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR],
	"sorun": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR, KabukArayuzu.Istek.SORUN],
	"tesekkur":
	[KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.AYARLAR, KabukArayuzu.Istek.TESEKKUR],
	"menu": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU],
	"gunluk": [KabukArayuzu.Istek.DURAKLAT, KabukArayuzu.Istek.MENU, KabukArayuzu.Istek.GUNLUK],
}

var _kabuk: Kabuk


func _initialize() -> void:
	_cek.call_deferred()


func _cek() -> void:
	var secenekler: PackedStringArray = OS.get_cmdline_user_args()
	root.borderless = true  # çerçeveli pencere bilgisayar ekranından uzun olamaz
	root.size = Vector2i(int(secenekler[2]), int(secenekler[3]))
	var parcalar: PackedStringArray = ProjectSettings.get_setting("oyun/parcalar")
	if "gunluk" not in parcalar:  # kapalı oyunda da takvim gözle denetlensin
		ProjectSettings.set_setting("oyun/parcalar", parcalar + PackedStringArray(["gunluk"]))
	var sahne: PackedScene = load("res://src/ana/acilis.tscn")
	_kabuk = sahne.instantiate()
	_kabuk.kayit_yolu = YOL
	_kabuk.yogunluk_oku = func() -> float: return float(secenekler[1])
	root.add_child(_kabuk)
	_oyuna_don()  # önceki koşunun kaydı varsa menüyle açılmıştır
	var ana: Ana = _kabuk.oyun
	ana.basla(TOHUM)
	var bugun: int = Gunluk.gun_no({"year": 2027, "month": 5, "day": 19})
	_kabuk.turlar.tarih_oku = func() -> Dictionary: return Gunluk.tarih(bugun)
	for gun: int in [bugun - 16, bugun - 9, bugun - 8, bugun - 4, bugun - 1]:
		_kabuk.turlar.gunluk.sonuclar[gun] = 1
	_kabuk.ayarlar.az_hareket = true
	_kabuk.ayarlar.muzik = false  # anahtarın iki hali de görünsün
	for dil: String in Ayarlar.diller:
		while _kabuk.ayarlar.dil != dil:
			_kabuk._on_ayar_secildi("dil")
		for ekran: String in EKRANLAR:
			for istek: KabukArayuzu.Istek in EKRANLAR[ekran]:
				_kabuk._on_istendi(istek)
			var hata: Error = await _yaz("%s-%s-%s.png" % [secenekler[0], dil, ekran])
			if hata != OK:
				quit(hata)
				return
			_oyuna_don()
	await Kapanis.bekle(self)
	quit()


func _yaz(yol: String) -> Error:
	for kare: int in 5:
		await process_frame
	await RenderingServer.frame_post_draw
	return root.get_texture().get_image().save_png(yol)


func _oyuna_don() -> void:
	while not _kabuk.akis.oynaniyor():
		if _kabuk.akis.ustte() == KabukAkisi.Ekran.MENU:
			_kabuk._on_istendi(KabukArayuzu.Istek.OYNA)
		else:
			_kabuk.geri()
