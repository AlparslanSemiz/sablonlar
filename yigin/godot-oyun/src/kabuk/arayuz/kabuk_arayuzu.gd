class_name KabukArayuzu
extends Control
## Kabuğun bütün ekranları. Yalnız gösterir ve basılanı bildirir; karar Kabuk'undur.

signal istendi(istek: Istek)
signal ayar_secildi(ayar: String)

enum Istek {
	OYNA,
	DURAKLAT,
	DEVAM,
	ONAY_ISTE,
	ONAYLA,
	AYARLAR,
	MENU,
	GERI,
	SORUN,
	KOPYALA,
	GUNLUK,
	GUNLUK_OYNA,
	TESEKKUR
}

const GECIS: float = 0.15
## Ekran değişince dokunma bu kadar kapalıdır: çift dokunuşun ikincisi yeni ekrana geçmesin.
const KILIT: float = 0.25

var _menu: KabukMenusu
var _duraklat: KabukPaneli = KabukPaneli.new("KABUK_DURAKLATILDI")
var _ayarlar: KabukPaneli = KabukPaneli.new("KABUK_AYARLAR")
var _onay: KabukPaneli = KabukPaneli.new("KABUK_ONAY_BASLIK", "KABUK_ONAY_METIN")
var _sorun: KabukPaneli = KabukPaneli.new("KABUK_SORUN", "KABUK_SORUN_METIN")
var _kopyala: Button
var _tesekkur: KabukPaneli = KabukPaneli.new("KABUK_TESEKKUR")
var _tesekkur_yazisi: TesekkurYazisi = TesekkurYazisi.new()
var _gunluk: KabukPaneli = KabukPaneli.new("KABUK_GUNLUK")
var _gunluk_oyna: Button
## Günlük parçası kapalıysa boştur ve menüde simgesi yoktur.
var _takvim: TakvimArkasi
var _duraklat_dugmesi: SimgeDugmesi = SimgeDugmesi.new(
	SimgeDugmesi.Simge.DURAKLAT, "KABUK_DURAKLAT"
)
var _ses_simgesi: SimgeDugmesi = SimgeDugmesi.new(SimgeDugmesi.Simge.SES, "KABUK_SES")
var _satirlar: Array[AyarSatiri] = []
var _perde: ColorRect = ColorRect.new()
var _kilit: Control = Control.new()
var _kilit_sayaci: Tween
var _perde_rengi: Color


func _init(oyun_adi: String, palet: KabukPaleti) -> void:
	theme = KabukTemasi.kur(palet)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	_perde_rengi = palet.perde
	_menu = KabukMenusu.new(oyun_adi)
	_menuyu_kur()
	_panelleri_kur()
	_duraklat_dugmesi.pressed.connect(istendi.emit.bind(Istek.DURAKLAT))
	var paneller: Array[Control] = [_duraklat, _ayarlar, _onay, _sorun, _gunluk, _tesekkur]
	for parca: Control in [_perde, _duraklat_dugmesi, _menu] + paneller + [_kilit]:
		add_child(parca)
	for ortu: Control in [_perde, _kilit]:
		ortu.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)


func goster(ekran: KabukAkisi.Ekran, yarim_tur: bool, hareketli: bool) -> void:
	var ekranlar: Dictionary[KabukAkisi.Ekran, Control] = {
		KabukAkisi.Ekran.MENU: _menu,
		KabukAkisi.Ekran.OYUN: _duraklat_dugmesi,
		KabukAkisi.Ekran.DURAKLAT: _duraklat,
		KabukAkisi.Ekran.AYARLAR: _ayarlar,
		KabukAkisi.Ekran.ONAY: _onay,
		KabukAkisi.Ekran.SORUN: _sorun,
		KabukAkisi.Ekran.GUNLUK: _gunluk,
		KabukAkisi.Ekran.TESEKKUR: _tesekkur,
	}
	for parca: Control in ekranlar.values():
		parca.visible = false
	_kopyala.text = "KABUK_PAYLAS" if Parcalar.acik("paylasma") else "KABUK_KOPYALA"
	_menu.oyna.text = "KABUK_DEVAM_ET" if yarim_tur else "KABUK_OYNA"
	# Menüde perde saydamdır: arkadaki yuva görünür ama dokunma oyuna geçmez.
	_perde.visible = ekran != KabukAkisi.Ekran.OYUN
	_perde.color = Color.TRANSPARENT if ekran == KabukAkisi.Ekran.MENU else _perde_rengi
	var acilan: Control = ekranlar[ekran]
	acilan.visible = true
	acilan.modulate.a = 1.0
	if hareketli and acilan is KabukPaneli:
		(acilan as KabukPaneli).zipla()
	elif hareketli:
		acilan.create_tween().tween_property(acilan, "modulate:a", 1.0, GECIS).from(0.0)
	_kilitle()


func tesekkurleri_yaz(oyunun: String) -> void:
	_tesekkur_yazisi.yaz(oyunun)


func kopyalandi() -> void:
	_kopyala.text = "KABUK_KOPYALANDI"


## Bugünün ayı ve düğmesi: yarım tur varsa sürer, oynandıysa yeniden oynanır.
func gunu_goster(turlar: TurYoneticisi) -> void:
	var bugun: int = turlar.bugun()
	_gunluk.baslik_yaz(_takvim.goster(turlar.gunluk, bugun))
	_gunluk_oyna.text = "KABUK_GUNLUK_OYNA"
	if turlar.yarim(bugun):
		_gunluk_oyna.text = "KABUK_DEVAM_ET"
	elif turlar.gunluk.oynandi(bugun):
		_gunluk_oyna.text = "KABUK_GUNLUK_YENIDEN"


func ayarlari_goster(ayarlar: Ayarlar) -> void:
	_ses_simgesi.kapali = not ayarlar.ses
	for satir: AyarSatiri in _satirlar:
		if satir.ayar == "dil":
			satir.deger_yaz(KabukMetinleri.DIL_ADI[ayarlar.dil])
		else:
			var acik: bool = ayarlar.sozluk()[satir.ayar]
			satir.ac(acik)


## `alan`: çentik dışında kalan yer, birimle.
func yerlestir(alan: Rect2, dikey: bool) -> void:
	_menu.yerlestir(alan, dikey)
	if _takvim != null:
		_takvim.diz(dikey)
	_tesekkur_yazisi.diz(alan.size.y)
	for panel: KabukPaneli in [_duraklat, _ayarlar, _onay, _sorun, _gunluk, _tesekkur]:
		panel.yerlestir(alan, dikey)
	var kutu: Rect2 = KabukOlcek.duraklat_kutusu(alan, dikey)
	_duraklat_dugmesi.position = kutu.position
	_duraklat_dugmesi.size = kutu.size


func _menuyu_kur() -> void:
	_menu.oyna.pressed.connect(istendi.emit.bind(Istek.OYNA))
	var ayar: SimgeDugmesi = SimgeDugmesi.new(SimgeDugmesi.Simge.AYARLAR, "KABUK_AYARLAR")
	ayar.pressed.connect(istendi.emit.bind(Istek.AYARLAR))
	_ses_simgesi.pressed.connect(ayar_secildi.emit.bind("ses"))
	_menu.simge_ekle(_ses_simgesi)
	if Parcalar.acik("gunluk"):
		var takvim: SimgeDugmesi = SimgeDugmesi.new(SimgeDugmesi.Simge.TAKVIM, "KABUK_GUNLUK")
		takvim.pressed.connect(istendi.emit.bind(Istek.GUNLUK))
		_menu.simge_ekle(takvim)
		_takvim = Parcalar.yukle("gunluk").new()
		_gunluk.uste_ekle(_takvim)
	_menu.simge_ekle(ayar)


func _panelleri_kur() -> void:
	_dugme(_duraklat, "KABUK_DEVAM", Istek.DEVAM).theme_type_variation = KabukTemasi.BIRINCIL
	_dugme(_duraklat, "KABUK_BASTAN", Istek.ONAY_ISTE)
	_dugme(_duraklat, "KABUK_AYARLAR", Istek.AYARLAR)
	_dugme(_duraklat, "KABUK_MENU", Istek.MENU)
	for ayar: String in [&"ses", &"muzik", &"titresim", &"az_hareket", &"dil"]:
		if not _secilebilir(ayar):
			continue
		var satir: AyarSatiri = AyarSatiri.new(ayar, "KABUK_" + ayar.to_upper())
		satir.pressed.connect(ayar_secildi.emit.bind(ayar))
		_ayarlar.ekle(satir)
		_satirlar.append(satir)
	var bilgi: SimgeDugmesi = SimgeDugmesi.new(SimgeDugmesi.Simge.BILGI, "KABUK_TESEKKUR")
	bilgi.pressed.connect(istendi.emit.bind(Istek.TESEKKUR))
	_ayarlar.basliga_ekle(bilgi)
	_dugme(_ayarlar, "KABUK_SORUN", Istek.SORUN)
	_dugme(_ayarlar, "KABUK_GERI", Istek.GERI).theme_type_variation = KabukTemasi.BIRINCIL
	_dugme(_onay, "KABUK_VAZGEC", Istek.GERI).theme_type_variation = KabukTemasi.BIRINCIL
	_dugme(_onay, "KABUK_BASTAN", Istek.ONAYLA)
	_kopyala = _dugme(_sorun, "KABUK_KOPYALA", Istek.KOPYALA)
	_kopyala.theme_type_variation = KabukTemasi.BIRINCIL
	_dugme(_sorun, "KABUK_GERI", Istek.GERI)
	_gunluk_oyna = _dugme(_gunluk, "KABUK_GUNLUK_OYNA", Istek.GUNLUK_OYNA)
	_gunluk_oyna.theme_type_variation = KabukTemasi.BIRINCIL
	_dugme(_gunluk, "KABUK_GERI", Istek.GERI)
	_tesekkur.uste_ekle(_tesekkur_yazisi)
	_dugme(_tesekkur, "KABUK_GERI", Istek.GERI).theme_type_variation = KabukTemasi.BIRINCIL


## Titreşimsiz ya da tek dilli oyunda o satır yoktur.
func _secilebilir(ayar: String) -> bool:
	if ayar == "dil":
		return Ayarlar.diller.size() > 1
	return ayar != "titresim" or Parcalar.acik("titresim")


func _dugme(panel: KabukPaneli, metin: String, istek: Istek) -> Button:
	var dugme: Button = Button.new()
	dugme.text = metin
	dugme.pressed.connect(istendi.emit.bind(istek))
	panel.ekle(dugme)
	return dugme


func _kilitle() -> void:
	if _kilit_sayaci != null:
		_kilit_sayaci.kill()
	_kilit.visible = true
	_kilit_sayaci = create_tween()
	_kilit_sayaci.tween_callback(_kilit.hide).set_delay(KILIT)
