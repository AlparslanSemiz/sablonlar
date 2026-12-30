extends SceneTree
## Mağaza ve telefon ikonlarını tek kaynaktan çizer: `icon.svg`, 108 birimlik kare; `arka` ve `on`
## kimlikli iki katman. Telefon ortadaki 72 birimi keser, `on` ortadaki 66 birimlik daireye sığar.
## godot --headless -s <bu dosya> -- <hedef klasör>

const KAYNAK: String = "res://icon.svg"
const BIRIM: float = 108.0
const GORUNEN: float = 72.0
## Uyarlanır ikonun katmanları: dosya adı -> atılan katman.
const KATMANLAR: Dictionary[String, String] = {"arka": "on", "on": "arka"}
const KATMAN_BOYU: int = 432
## Motorun açılış resmi (project.godot `boot_splash/image`): saydam zeminde `on` katmanı. Katman
## resmin 0,7'sidir: 411 dp enli telefonda Android'in 288 dp'lik açılış simgesiyle aynı boya gelir.
const SPLASH: String = "res://varlik/splash.png"
const SPLASH_SIZE: int = 1080
const SPLASH_LAYER: int = 756
## Kesilmiş bütün ikon: telefonun eskisi, Google Play sayfası, App Store.
const BUTUNLER: Dictionary[String, int] = {"ana": 192, "play": 512, "ios": 1024}


func _initialize() -> void:
	var hedef: String = OS.get_cmdline_user_args()[0]
	var svg: String = FileAccess.get_file_as_string(KAYNAK)
	for ad: String in KATMANLAR:
		var katman: Image = _ciz(_katmansiz(svg, KATMANLAR[ad]), KATMAN_BOYU)
		_yaz(katman, hedef, ad)
		if ad == "on":
			_yaz(_tek_renk(katman), hedef, "tek_renk")
	_write_splash(_ciz(_katmansiz(svg, "arka"), SPLASH_LAYER))
	for ad: String in BUTUNLER:
		var boy: int = BUTUNLER[ad]
		var butun: Image = _ciz(svg, roundi(boy * BIRIM / GORUNEN))
		var kenar: int = (butun.get_width() - boy) / 2
		var ikon: Image = butun.get_region(Rect2i(kenar, kenar, boy, boy))
		ikon.convert(Image.FORMAT_RGB8)  # App Store saydam ikon kabul etmez
		_yaz(ikon, hedef, ad)
	quit()


## Değişmeyen dosyaya dokunulmaz, Godot onu yeniden içe aktarmasın.
func _write_splash(layer: Image) -> void:
	var splash: Image = Image.create_empty(SPLASH_SIZE, SPLASH_SIZE, false, Image.FORMAT_RGBA8)
	var margin: int = (SPLASH_SIZE - SPLASH_LAYER) / 2
	layer.convert(Image.FORMAT_RGBA8)
	splash.blit_rect(layer, Rect2i(Vector2i.ZERO, layer.get_size()), Vector2i(margin, margin))
	var png: PackedByteArray = splash.save_png_to_buffer()
	if FileAccess.get_file_as_bytes(SPLASH) == png:
		return
	var file: FileAccess = FileAccess.open(SPLASH, FileAccess.WRITE)
	if file == null or not file.store_buffer(png):
		push_error("yazılamadı: " + SPLASH)


func _katmansiz(svg: String, ad: String) -> String:
	var desen: RegEx = RegEx.create_from_string('(?s)<g id="%s">.*?</g>' % ad)
	if desen.search(svg) == null:
		push_error('icon.svg: <g id="%s"> katmanı yok' % ad)
	return desen.sub(svg, "")


func _ciz(svg: String, boy: int) -> Image:
	var resim: Image = Image.new()
	var hata: Error = resim.load_svg_from_string(svg, boy / BIRIM)
	if hata != OK or resim.get_width() != boy or resim.get_height() != boy:
		push_error("icon.svg %d birimlik kare değil" % int(BIRIM))
	return resim


func _tek_renk(katman: Image) -> Image:
	var sonuc: Image = katman.duplicate()
	for y: int in sonuc.get_height():
		for x: int in sonuc.get_width():
			sonuc.set_pixel(x, y, Color(1, 1, 1, sonuc.get_pixel(x, y).a))
	return sonuc


func _yaz(resim: Image, hedef: String, ad: String) -> void:
	if resim.save_png("%s/%s.png" % [hedef, ad]) != OK:
		push_error("yazılamadı: " + ad)
