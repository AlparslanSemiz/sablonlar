class_name Kabuk
extends Control
## Oyunun çevresi: ana menü, duraklatma, ayarlar, kayıt, geri hareketi. Oyunu yalnız KabukOyunu
## yüzünden tanır; hangi oyun olduğunu `src/ana/acilis.tscn` söyler.

const GERCEK_KAYIT: String = "user://kayit.kbk"
const DENEME_KAYDI: String = "user://deneme/kayit.kbk"
## Oyunun kendi katmanlarının üstünde.
const KATMAN: int = 1000
const SES_YOLU: StringName = &"Ses"
const MUZIK_YOLU: StringName = &"Muzik"

## Kökü KabukOyunu olan sahne.
@export var oyun_sahnesi: PackedScene
## Ana menünün arkasındaki yuva; boşsa düz zemin.
@export var menu_arkasi: PackedScene
## Menüdeki ad; boşsa project.godot'taki.
@export var oyun_adi: String = ""
@export var palet: KabukPaleti
## Boşsa: ana sahneyken oyuncunun kaydı, testte ya da robotta açılmışsa deneme kaydı.
@export var kayit_yolu: String = ""

var oyun: KabukOyunu
var akis: KabukAkisi
var ayarlar: Ayarlar
## Aşağıdakileri test değiştirir: çentiksiz alan (piksel), 1 dp'nin pikseli, uygulamadan çıkış.
var guvenli_oku: Callable = _cihazin_guvenli_alani
var yogunluk_oku: Callable = _cihazin_yogunlugu
var cikis: Callable = _uygulamadan_cik
var gunluk: KabukGunlugu = KabukGunlugu.new()

var _kayit: Kayit
var _arayuz: KabukArayuzu
var _yuva: Control = Control.new()
## Oyunda sürdürülebilir bir tur açıldı mı.
var _tur_var: bool = false


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().quit_on_go_back = false
	Ceviri.ekle(KabukMetinleri.TABLO)
	ayarlar = Ayarlar.new(
		OS.get_locale_language(), DisplayServer.accessibility_should_reduce_animation() == 1
	)
	_parcalari_kur()
	_kaydi_yukle()
	get_viewport().size_changed.connect(_yerlestir)
	_yerlestir()


func _exit_tree() -> void:
	get_tree().paused = false


func _notification(ne: int) -> void:
	if akis == null:
		return
	match ne:
		NOTIFICATION_WM_GO_BACK_REQUEST:
			geri()
		NOTIFICATION_APPLICATION_PAUSED:
			_arkaya_gec("durdu")
		NOTIFICATION_APPLICATION_FOCUS_OUT:
			_arkaya_gec("odak")
		NOTIFICATION_WM_CLOSE_REQUEST:
			kaydet()


## Bilgisayarda Esc, Android geri hareketiyle aynıdır.
func _unhandled_input(olay: InputEvent) -> void:
	if olay.is_action_pressed("ui_cancel"):
		get_viewport().set_input_as_handled()
		geri()


func geri() -> void:
	var once: KabukAkisi.Ekran = akis.ustte()
	var surer: bool = akis.geri()
	gunluk.geri(once, akis.ustte(), not surer)
	if surer:
		_uygula()
		return
	kaydet()
	cikis.call()


func _arkaya_gec(olay: String) -> void:
	if akis.duraklat():
		_uygula()
	var yazildi: bool = kaydet()
	gunluk.arkaplan(olay, akis.ustte(), yazildi, _durum())


func kaydet() -> bool:
	var veri: Dictionary = {
		"ayarlar": ayarlar.sozluk(),
		"tur": _durum(),
		"ilerleme": oyun.ilerleme(),
	}
	var yazildi: bool = _kayit.yaz(veri)
	if not yazildi:
		push_warning("kayit yazilamadi")
	return yazildi


## Yarım turun durumu; sürdürülecek tur yoksa boş.
func _durum() -> Dictionary:
	return oyun.durum() if _tur_var else {}


func _parcalari_kur() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_yuva.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_yuva.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_yuva)
	if menu_arkasi != null:
		_yuva.add_child(menu_arkasi.instantiate())
	oyun = oyun_sahnesi.instantiate() as KabukOyunu
	oyun.process_mode = Node.PROCESS_MODE_PAUSABLE
	add_child(oyun)
	var ad: String = ProjectSettings.get_setting("application/config/name")
	_arayuz = KabukArayuzu.new(
		oyun_adi if not oyun_adi.is_empty() else ad, palet if palet != null else KabukPaleti.new()
	)
	_arayuz.istendi.connect(_on_istendi)
	_arayuz.ayar_secildi.connect(_on_ayar_secildi)
	var katman: CanvasLayer = CanvasLayer.new()
	katman.layer = KATMAN
	add_child(katman)
	katman.add_child(_arayuz)


func _kaydi_yukle() -> void:
	if kayit_yolu.is_empty():
		kayit_yolu = GERCEK_KAYIT if get_tree().current_scene == self else DENEME_KAYDI
	_kayit = Kayit.new(kayit_yolu, oyun.kayit_surumu(), oyun.goc)
	var veri: Dictionary = _kayit.oku()
	ayarlar.yukle(_parca(veri, "ayarlar"))
	_ayarlari_uygula()
	oyun.ilerleme_yukle(_parca(veri, "ilerleme"))
	var tur: Dictionary = _parca(veri, "tur")
	_tur_var = not tur.is_empty() and oyun.surdur(tur)
	akis = KabukAkisi.new(veri.is_empty())
	var sonuc: String = "surdu" if _tur_var else ("yok" if tur.is_empty() else "reddedildi")
	if akis.oynaniyor():
		_yeni_tur()
		sonuc = "yeni"
	_uygula()
	gunluk.acilis(sonuc, _durum(), akis.ustte(), ayarlar.dil)


func _parca(veri: Dictionary, ad: String) -> Dictionary:
	return veri[ad] if veri.get(ad) is Dictionary else {}


func _yeni_tur() -> void:
	oyun.baslat()
	_tur_var = true


func _yarim_tur() -> bool:
	return not _durum().is_empty()


## Akış değişince: ağacı durdurur ya da yürütür, doğru ekranı gösterir, kaydeder.
func _uygula() -> void:
	var durakta: bool = not akis.oynaniyor()
	if durakta != get_tree().paused:
		oyun.duraklat(durakta)
	get_tree().paused = durakta
	oyun.visible = not akis.menude()
	_yuva.visible = akis.menude()
	_arayuz.goster(akis.ustte(), _yarim_tur(), not ayarlar.az_hareket)
	kaydet()


func _on_istendi(istek: KabukArayuzu.Istek) -> void:
	match istek:
		KabukArayuzu.Istek.OYNA:
			if akis.oyna() and not _yarim_tur():
				_yeni_tur()
		KabukArayuzu.Istek.ONAYLA:
			if akis.onayla():
				_yeni_tur()
		KabukArayuzu.Istek.DURAKLAT:
			akis.duraklat()
		KabukArayuzu.Istek.DEVAM:
			akis.devam()
		KabukArayuzu.Istek.ONAY_ISTE:
			akis.onay_iste()
		KabukArayuzu.Istek.AYARLAR:
			akis.ayarlar()
		KabukArayuzu.Istek.MENU:
			akis.menuye()
		KabukArayuzu.Istek.GERI:
			akis.geri()
	_uygula()


func _on_ayar_secildi(ayar: String) -> void:
	var onceki_dil: String = ayarlar.dil
	ayarlar.degistir(ayar)
	_ayarlari_uygula()
	if ayarlar.dil != onceki_dil:
		gunluk.dil(onceki_dil, ayarlar.dil, tr("KABUK_DEVAM"))
	kaydet()


func _ayarlari_uygula() -> void:
	TranslationServer.set_locale(ayarlar.dil)
	_sesi_ac(SES_YOLU, ayarlar.ses)
	_sesi_ac(MUZIK_YOLU, ayarlar.muzik)
	_arayuz.ayarlari_goster(ayarlar)
	oyun.ayar_degisti(ayarlar)


## Ses yolu projede yoksa kurulur; oyun çalarını `bus = "Ses"` ya da `"Muzik"` ile bağlar.
func _sesi_ac(yol: StringName, acik: bool) -> void:
	if AudioServer.get_bus_index(yol) < 0:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, yol)
	AudioServer.set_bus_mute(AudioServer.get_bus_index(yol), not acik)


func _yerlestir() -> void:
	var pencere: Vector2 = get_window().size
	var yogunluk: float = yogunluk_oku.call()
	var guvenli: Rect2 = guvenli_oku.call()
	var birim: float = KabukOlcek.birim(pencere, yogunluk)
	var ekrandan: Transform2D = get_viewport().get_screen_transform().affine_inverse()
	_arayuz.position = ekrandan * Vector2.ZERO
	_arayuz.scale = ekrandan.get_scale() * birim
	_arayuz.size = pencere / birim
	var alan: Rect2 = KabukOlcek.alan(pencere, guvenli, birim)
	_arayuz.yerlestir(alan, pencere.y >= pencere.x)
	gunluk.centik(pencere, guvenli, birim)


## Bilgisayarda ve webde pencerenin tamamı kullanılır (boş alan).
func _cihazin_guvenli_alani() -> Rect2:
	return DisplayServer.get_display_safe_area() if OS.has_feature("mobile") else Rect2i()


func _cihazin_yogunlugu() -> float:
	if OS.has_feature("mobile"):
		return DisplayServer.screen_get_dpi() / 160.0
	return DisplayServer.screen_get_dpi() / 96.0 if OS.has_feature("web") else 1.0


func _uygulamadan_cik() -> void:
	if not OS.has_feature("web"):
		get_tree().quit()
