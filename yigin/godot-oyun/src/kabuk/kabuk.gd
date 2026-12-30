class_name Kabuk
extends Control
## Oyunun çevresi: ana menü, duraklatma, ayarlar, kayıt, geri hareketi. Oyunu yalnız KabukOyunu
## yüzünden tanır; hangi oyun olduğunu `src/ana/acilis.tscn` söyler.

const GERCEK_KAYIT: String = "user://kayit.kbk"
const DENEME_KAYDI: String = "user://deneme/kayit.kbk"
## Oyunun kendi katmanlarının üstünde.
const KATMAN: int = 1000

## Kökü KabukOyunu olan sahne.
@export var oyun_sahnesi: PackedScene
## Ana menünün arkasındaki yuva; boşsa düz zemin.
@export var menu_arkasi: PackedScene
## Menüdeki ad; boşsa project.godot'taki.
@export var oyun_adi: String = ""
@export var palet: KabukPaleti
## Kabuğun ve oyunun düğme sesi; boşsa düğmeler sessizdir.
@export var tik: AudioStream
## Boşsa: ana sahneyken oyuncunun kaydı, testte ya da robotta açılmışsa deneme kaydı.
@export var kayit_yolu: String = ""

var oyun: KabukOyunu
var akis: KabukAkisi
var ayarlar: Ayarlar
## Aşağıdakileri test değiştirir: çentiksiz alan (piksel), 1 dp'nin pikseli, uygulamadan çıkış.
var guvenli_oku: Callable = Cihaz.guvenli_alan
var yogunluk_oku: Callable = Cihaz.yogunluk
var cikis: Callable = Cihaz.cik
var gunluk: KabukGunlugu = KabukGunlugu.new()
var turlar: TurYoneticisi
var hatalar: HataDinleyici

var _yazici: KayitYazici
var _sira: KayitSirasi = KayitSirasi.new()
## Arkada yazılan son hamlenin günlük bilgisi.
var _hamle_ozeti: String
var _hamle_suresi: float
var _arayuz: KabukArayuzu
var _yuva: Control = Control.new()


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().quit_on_go_back = false
	Ceviri.ekle(KabukMetinleri.TABLO)
	ayarlar = Ayarlar.new(OS.get_locale_language(), Cihaz.az_hareket())
	Ayarlar.gecerli = ayarlar
	if kayit_yolu.is_empty():
		kayit_yolu = GERCEK_KAYIT if get_tree().current_scene == self else DENEME_KAYDI
	hatalar = HataDinleyici.kur(kayit_yolu.get_basename() + "-hata.txt")
	KabukSesi.kur(self, tik)
	_parcalari_kur()
	_kaydi_yukle()
	get_viewport().size_changed.connect(_yerlestir)
	_yerlestir()
	LaunchCover.raise_over(self, oyun.prepare_launch, KATMAN + 2)


func _process(gecen: float) -> void:
	var sirada: bool = _sira.sira_geldi(gecen)
	if _yazici.bitti():
		var yazildi: bool = _yazici.bekle()
		gunluk.hamle(yazildi, _hamle_suresi, _hamle_ozeti)
		_yazilamadiysa_uyar(yazildi)
	if sirada and not _yazici.yaziyor():
		_hamleyi_kaydet()


func _exit_tree() -> void:
	_yazici.bekle()
	OS.remove_logger(hatalar)
	get_tree().paused = false
	Ayarlar.gecerli = Ayarlar.new(ayarlar.dil)
	Canlilik.uygula(Ayarlar.gecerli)
	KabukSesi.kapat()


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
	gunluk.arkaplan(olay, akis.ustte(), kaydet(), turlar.durum())


## Dönünce yazılmıştır; sistem uygulamayı hemen ardından öldürebilir.
func kaydet() -> bool:
	var yazildi: bool = _yazici.yaz(_veri())
	_sira.yazildi()
	_yazilamadiysa_uyar(yazildi)
	return yazildi


## Oyun sürerken: diski beklemez.
func _hamleyi_kaydet() -> void:
	_hamle_ozeti = gunluk.ozet(turlar.durum())
	var basi: int = Time.get_ticks_usec()
	_yazici.arkada_yaz(_veri())
	_hamle_suresi = (Time.get_ticks_usec() - basi) / 1000.0
	_sira.yazildi()


func _yazilamadiysa_uyar(yazildi: bool) -> void:
	if not yazildi:
		push_warning("kayit yazilamadi")


func _veri() -> Dictionary:
	return {
		"ayarlar": ayarlar.sozluk(),
		"tur": turlar.durum(),
		"ilerleme": oyun.ilerleme(),
		"gunluk": turlar.gunluk.sozluk(),
	}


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
	oyun.hamle_bitti.connect(_sira.bildir)
	turlar = TurYoneticisi.new(oyun)
	oyun.tur_bitti.connect(_on_tur_bitti)
	oyun.yeni_tur_istendi.connect(_on_yeni_tur_istendi)
	oyun.gelir = Gelir.ac(kayit_yolu.get_basename() + "-sahiplik.kbk")
	oyun.platform = Platform.ac()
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
	var kayit: Kayit = Kayit.new(kayit_yolu, oyun.kayit_surumu(), oyun.goc)
	_yazici = KayitYazici.new(kayit)
	var veri: Dictionary = kayit.oku()
	ayarlar.yukle(_parca(veri, "ayarlar"))
	_ayarlari_uygula()
	oyun.ilerleme_yukle(_parca(veri, "ilerleme"))
	turlar.gunluk.yukle(_parca(veri, "gunluk"))
	var tur: Dictionary = _parca(veri, "tur")
	akis = KabukAkisi.new(veri.is_empty())
	var sonuc: String = (
		"surdu" if turlar.surdur(tur) else ("yok" if tur.is_empty() else "reddedildi")
	)
	if akis.oynaniyor():
		turlar.yeni()
		sonuc = "yeni"
	_uygula()
	gunluk.acilis(sonuc, turlar.durum(), akis.ustte(), ayarlar.dil)
	gunluk.hareket(Cihaz.hareket_ozeti(), ayarlar)


func _parca(veri: Dictionary, ad: String) -> Dictionary:
	return veri[ad] if veri.get(ad) is Dictionary else {}


## Akış değişince: ağacı durdurur ya da yürütür, doğru ekranı gösterir, kaydeder.
func _uygula() -> void:
	var durakta: bool = not akis.oynaniyor()
	if durakta != get_tree().paused:
		oyun.duraklat(durakta)
	get_tree().paused = durakta
	oyun.visible = not akis.menude()
	_yuva.visible = akis.menude()
	if akis.ustte() == KabukAkisi.Ekran.GUNLUK:
		_arayuz.gunu_goster(turlar)
	_arayuz.goster(akis.ustte(), turlar.yarim(TurYoneticisi.SIRADAN), not ayarlar.az_hareket)
	kaydet()


func _on_istendi(istek: KabukArayuzu.Istek) -> void:
	KabukSesi.tikla()
	match istek:
		KabukArayuzu.Istek.KOPYALA:
			_sorunu_bildir()
			return
		KabukArayuzu.Istek.OYNA:
			if akis.oyna():
				turlar.gec(TurYoneticisi.SIRADAN)
		KabukArayuzu.Istek.GUNLUK_OYNA:
			if akis.gunluk_oyna():
				turlar.gec(turlar.bugun())
		KabukArayuzu.Istek.ONAYLA:
			if akis.onayla():
				turlar.yeni()
		_:
			_gezin(istek)
	_uygula()


## Yalnız ekran değiştiren istekler.
func _gezin(istek: KabukArayuzu.Istek) -> void:
	var gecis: Dictionary[KabukArayuzu.Istek, Callable] = {
		KabukArayuzu.Istek.DURAKLAT: akis.duraklat,
		KabukArayuzu.Istek.DEVAM: akis.devam,
		KabukArayuzu.Istek.ONAY_ISTE: akis.onay_iste,
		KabukArayuzu.Istek.AYARLAR: akis.ayarlar,
		KabukArayuzu.Istek.MENU: akis.menuye,
		KabukArayuzu.Istek.GERI: akis.geri,
		KabukArayuzu.Istek.SORUN: akis.sorun,
		KabukArayuzu.Istek.GUNLUK: akis.gunluk,
		KabukArayuzu.Istek.TESEKKUR: akis.tesekkur,
	}
	gecis[istek].call()


## Kendiliğinden hiçbir şey gitmez: paylaşım penceresinde ya da panoda, gerisi oyuncunun.
func _sorunu_bildir() -> void:
	var metin: String = Cihaz.sorun_metni(get_window().size, ayarlar.dil, hatalar.metin())
	if not oyun.platform.paylas(metin):
		DisplayServer.clipboard_set(metin)
		_arayuz.kopyalandi()


func _on_tur_bitti(sonuc: int) -> void:
	turlar.gunluk.bitir(sonuc)
	_sira.bildir()


func _on_yeni_tur_istendi() -> void:
	turlar.yeni_istendi()
	_sira.bildir()


func _on_ayar_secildi(ayar: String) -> void:
	var onceki_dil: String = ayarlar.dil
	ayarlar.degistir(ayar)
	_ayarlari_uygula()
	KabukSesi.tikla()
	if ayarlar.dil != onceki_dil:
		gunluk.dil(onceki_dil, ayarlar.dil, tr("KABUK_DEVAM"))
	kaydet()


func _ayarlari_uygula() -> void:
	TranslationServer.set_locale(ayarlar.dil)
	KabukSesi.ac(KabukSesi.YOL, ayarlar.ses)
	KabukSesi.ac(KabukSesi.MUZIK_YOLU, ayarlar.muzik)
	Canlilik.uygula(ayarlar)
	_arayuz.ayarlari_goster(ayarlar)
	oyun.ayar_degisti(ayarlar)
	_arayuz.tesekkurleri_yaz(oyun.tesekkurler())


func _yerlestir() -> void:
	var pencere: Vector2 = get_window().size
	var yogunluk: float = yogunluk_oku.call()
	var guvenli: Rect2 = guvenli_oku.call()
	var birim: float = KabukOlcek.birim(pencere, yogunluk)
	var ekrandan: Transform2D = get_viewport().get_screen_transform().affine_inverse()
	_arayuz.position = ekrandan * Vector2.ZERO
	_arayuz.scale = ekrandan.get_scale() * birim
	_arayuz.size = pencere / birim
	_arayuz.yerlestir(KabukOlcek.alan(pencere, guvenli, birim), pencere.y >= pencere.x)
	gunluk.centik(pencere, guvenli, birim)
