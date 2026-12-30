extends SceneTree
## Mağaza kareleri, öne çıkan görsel ve video; oyunun gerçek ekranından. Planı `gorev magaza` yazar.
## godot -s tests/robot/magaza.gd -- <kareler|kapak|video> <plan.json>

const YOL: String = "user://deneme/magaza.kbk"
const KAPAK: Vector2i = Vector2i(1024, 500)
const KAPAK_KARESI: Vector2i = Vector2i(1080, 1920)
const YERLESME: int = 4
## Önceki anın parçacıkları sonrakine karışmasın (saniyede 60 kare).
const SONME: int = 100
## Biten sesin bırakılması (ms)
const SES_SONMESI: int = 400
## Yazı bandı: Google Play başlığın görselin beşte birini geçmemesini ister.
const BANT: float = 0.17

var _kabuk: Kabuk
var _plan: Dictionary
var _yogunluk: float = 1.0
var _bant: float = BANT
var _yazi: MagazaYazisi


func _initialize() -> void:
	_kos.call_deferred()


func _kos() -> void:
	var secenekler: PackedStringArray = OS.get_cmdline_user_args()
	_plan = JSON.parse_string(FileAccess.get_file_as_string(secenekler[1]))
	seed(1)
	root.unfocusable = true  # kullanıcının penceresinden odağı almaz
	root.borderless = true  # çerçeveli pencere bilgisayar ekranından uzun olamaz
	_ac()
	var tamam: bool
	match secenekler[0]:
		"kareler":
			tamam = await _kareler()
		"kapak":
			tamam = await _kapak()
		"video":
			tamam = await _video()
	await Kapanis.bekle(self)
	if is_instance_valid(_kabuk):
		_kabuk.queue_free()
		await _bekle(SONME)
	await Kapanis.bekle(self)
	var son: int = Time.get_ticks_msec() + SES_SONMESI
	while Time.get_ticks_msec() < son:  # ses sunucusu gerçek zamanla bırakır, film zamanıyla değil
		await process_frame
	quit(0 if tamam else 1)


func _ac() -> void:
	var sahne: PackedScene = load("res://src/ana/acilis.tscn")
	_kabuk = sahne.instantiate()
	_kabuk.kayit_yolu = YOL
	_kabuk.gunluk.acik = false
	_kabuk.yogunluk_oku = func() -> float: return _yogunluk
	_kabuk.guvenli_oku = _guvenli
	root.add_child(_kabuk)
	_kabuk.oyun.set("guvenli_oku", _guvenli)
	_kabuk._on_istendi(KabukArayuzu.Istek.OYNA)  # önceki koşunun kaydı varsa menüyle açılmıştır
	_kabuk.akis = DurmazAkis.new(true)
	while _kabuk.ayarlar.dil != _plan["dil"]:
		_kabuk._on_ayar_secildi("dil")
	_yazi = MagazaYazisi.new(_kabuk.palet if _kabuk.palet != null else KabukPaleti.new())
	root.add_child(_yazi)


## Başlığın bandı oyuna çentik gibi görünür: oyun altına kendi düzeniyle yerleşir, küçültülmez.
func _guvenli() -> Rect2:
	var ust: float = root.size.y * _bant
	return Rect2(0, ust, root.size.x, root.size.y - ust)


func _boyutlan(boyut: Vector2i, yogunluk: float) -> void:
	_yogunluk = yogunluk
	root.size = boyut
	await _bekle(YERLESME)
	_kabuk.oyun.resized.emit()  # aynı boyda bandı değişen ekran da yeniden dizilsin
	_kabuk._yerlestir()


func _bekle(kac: int) -> void:
	for kare: int in kac:
		await process_frame


## Oyunu ana getirir, bandı varsa başlığını yazar.
func _hazirla(istek: Dictionary) -> bool:
	var an: String = istek["ad"]
	if _bant > 0 and not _basligi_yaz(istek):
		return false
	if _plan.get("saniye") == null:  # filmde anlar arasında beklenmez, sahne kesilir
		await _bekle(SONME)
	if await MagazaAnlari.hazirla(_kabuk.oyun, an) and _kabuk.akis.oynaniyor():
		return true
	push_error("magaza: '%s' ani acilamadi (tests/robot/magaza_anlari.gd)" % an)
	return false


func _kareler() -> bool:
	var boylar: Array = _plan["boylar"]
	var anlar: Array = _plan["anlar"]
	for boy: Dictionary in boylar:
		var en: int = boy["en"]
		var yukseklik: int = boy["boy"]
		var yogunluk: float = boy["yogunluk"]
		await _boyutlan(Vector2i(en, yukseklik), yogunluk)
		for sira: int in anlar.size():
			var an: Dictionary = anlar[sira]
			if not await _hazirla(an):
				return false
			var kare: Image = await _kare()
			var yol: String = "%s%d-%s.png" % [boy["on_ek"], sira + 1, an["ad"]]
			if kare.get_size() != root.size or kare.save_png(yol) != OK:
				push_error("magaza: kare yazilamadi: %s %s" % [yol, kare.get_size()])
				return false
	return true


func _basligi_yaz(an: Dictionary) -> bool:
	var bant: Rect2 = Rect2(0, 0, root.size.x, root.size.y * _bant)
	var baslik: String = an["baslik"]
	if _yazi.yaz(baslik, bant):
		return true
	push_error("magaza: baslik iki satira sigmadi: %s" % baslik)
	return false


## Saydamlıksız: iki mağaza da alfa kanallı ekran görüntüsünü geri çevirir.
func _kare() -> Image:
	await RenderingServer.frame_post_draw
	var kare: Image = root.get_texture().get_image()
	kare.convert(Image.FORMAT_RGB8)
	return kare


func _kapak() -> bool:
	_bant = 0.0
	await _boyutlan(KAPAK_KARESI, 2.625)
	if not await _hazirla({"ad": _plan["one_cikan"]}):
		return false
	var kare: Image = await _kare()
	var oyun: KabukOyunu = _kabuk.oyun
	var piksele: Transform2D = root.get_screen_transform() * oyun.get_global_transform_with_canvas()
	var kutu: Rect2i = Rect2i(piksele * MagazaAnlari.kapak_kutusu(oyun))
	await Kapanis.bekle(self)  # çalan ses kabukla silinirse çıkışta sızıntı sayılır
	_kabuk.queue_free()
	root.size = KAPAK
	root.content_scale_size = KAPAK
	await _bekle(YERLESME)
	var ad: String = _plan["ad"]
	if not _yazi.kapak(ad, kare.get_region(kutu), KAPAK):
		push_error("magaza: ad one cikan gorsele sigmadi")
		return false
	await _bekle(YERLESME)
	var yol: String = _plan["kapak_yolu"]
	return (await _kare()).save_png(yol) == OK


## Film kipinde (`--write-movie`) koşar; pencerenin boyu baştan doğrudur, burada değişmez. İlk
## `acilis` saniyesini `gorev magaza video` keser.
func _video() -> bool:
	var en: int = _plan["en"]
	var yukseklik: int = _plan["boy"]
	var yogunluk: float = _plan["yogunluk"]
	var acilis: float = _plan["acilis"]
	var acildi: SceneTreeTimer = create_timer(acilis, true, false, true)
	await _boyutlan(Vector2i(en, yukseklik), yogunluk)
	if root.size != Vector2i(en, yukseklik):
		push_error("magaza: pencere %s, film kirpilirdi" % root.size)
		return false
	await acildi.timeout
	var anlar: Array = _plan["anlar"]
	var sure: float = _plan["saniye"]
	sure /= anlar.size()
	for an: Dictionary in anlar:
		var ad: String = an["ad"]
		if not await _hazirla(an):
			return false
		var son: SceneTreeTimer = create_timer(sure, true, false, true)
		MagazaAnlari.canlandir(_kabuk.oyun, ad, sure)
		await son.timeout
	await _bekle(SONME)
	return true


## Kullanıcı başka pencereye geçince çekim duraklamasın.
class DurmazAkis:
	extends KabukAkisi

	func duraklat() -> bool:
		return false
