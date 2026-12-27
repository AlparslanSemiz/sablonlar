class_name KabukTesti
extends GutTest
## Kabuk testlerinin ortak kurulumu: her test kendi geçici kaydıyla açılır, oyuncunun kaydına
## dokunmaz. Kabuk ağacı durdurduğu için test duraklamada da yürür. `oyun.toml` ne derse desin kabuk
## iki dil, titreşim ve günün turuyla sınanır.

const KUCUK: Vector2i = Vector2i(360, 640)
const YATAY: Vector2i = Vector2i(640, 360)

var kabuk: Kabuk
## Kabuğun ekleneceği yer.
var kap: Node = self
var cikis_sayisi: int = 0
var gunluk_acik: bool = true
var satirlar: Array[String] = []
var oyunun_dilleri: PackedStringArray = Ayarlar.diller
var yol: String = "user://deneme/kabuk-%d.kbk" % OS.get_process_id()
var hata_yolu: String = yol.get_basename() + "-hata.txt"
var _ilk_boyut: Vector2i
var _ilk_taslak: Vector2i
var _ilk_dil: String
var _oyunun_parcalari: PackedStringArray = ProjectSettings.get_setting("oyun/parcalar")


func before_all() -> void:
	_ilk_boyut = get_window().size
	_ilk_taslak = get_window().content_scale_size
	_ilk_dil = TranslationServer.get_locale()
	process_mode = Node.PROCESS_MODE_ALWAYS


func after_all() -> void:
	get_window().size = _ilk_boyut
	get_window().content_scale_size = _ilk_taslak
	TranslationServer.set_locale(_ilk_dil)


func before_each() -> void:
	cikis_sayisi = 0
	gunluk_acik = true
	satirlar.clear()
	kaydi_sil()
	Ayarlar.diller = ["en", "tr"]
	ProjectSettings.set_setting("oyun/parcalar", PackedStringArray(["titresim", "gunluk"]))


func after_each() -> void:
	kapat()
	kaydi_sil()
	Ayarlar.diller = oyunun_dilleri
	ProjectSettings.set_setting("oyun/parcalar", _oyunun_parcalari)


func kaydi_sil() -> void:
	for dosya: String in [yol, yol + ".gecici", yol + ".yedek", yol + ".bozuk", hata_yolu]:
		if FileAccess.file_exists(dosya):
			DirAccess.remove_absolute(dosya)


## Uygulama açılır; `kapat`tan sonra yeniden açmak yeniden başlatmaktır.
func ac(sahne: PackedScene = SahteOyun.sahne(), boyut: Vector2i = KUCUK) -> void:
	get_window().size = boyut
	kabuk = Kabuk.new()
	kabuk.oyun_sahnesi = sahne
	kabuk.kayit_yolu = yol
	kabuk.yogunluk_oku = func() -> float: return 1.0
	kabuk.cikis = func() -> void: cikis_sayisi += 1
	kabuk.gunluk.acik = gunluk_acik
	kabuk.gunluk.yazici = func(satir: String) -> void: satirlar.append(satir)
	kap.add_child(kabuk)


func kapat() -> void:
	if is_instance_valid(kabuk):
		kabuk.free()


func bildir(ne: int) -> void:
	get_tree().root.propagate_notification(ne)


## Ekranda görünen, yazısı ya da adı `anahtar` olan düğme; yoksa null.
func dugme(anahtar: String) -> Button:
	for aday: Node in kabuk.find_children("*", "Button", true, false):
		var bulunan: Button = aday
		var simge: SimgeDugmesi = aday as SimgeDugmesi
		var adi: String = bulunan.text if simge == null else simge.ad
		if adi == anahtar and bulunan.is_visible_in_tree():
			return bulunan
	return null


## Düğmenin pencere pikselindeki kutusu.
func piksel(parca: Control) -> Rect2:
	var donusum: Transform2D = (
		parca.get_viewport().get_screen_transform() * parca.get_global_transform_with_canvas()
	)
	return donusum * Rect2(Vector2.ZERO, parca.size)


## Gerçek parmak dokunuşu; ekran geçişinin kilidi önce açılır.
func dokun(anahtar: String) -> void:
	await wait_seconds(KabukArayuzu.KILIT + 0.05)
	await dokun_hemen(anahtar)


func dokun_hemen(anahtar: String) -> void:
	var hedef: Button = dugme(anahtar)
	assert_not_null(hedef, "ekranda yok: " + anahtar)
	if hedef != null:
		await dokun_yere(piksel(hedef).get_center())


func dokun_yere(yer: Vector2) -> void:
	for basili: bool in [true, false]:
		var olay: InputEventScreenTouch = InputEventScreenTouch.new()
		olay.position = yer
		olay.pressed = basili
		Input.parse_input_event(olay)
		await wait_process_frames(2)
