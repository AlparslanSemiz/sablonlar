class_name Ayarlar
extends RefCounted
## Oyuncunun ayarları. Kayıttan gelen tanınmayan ya da yanlış türde değer yok sayılır.

const ANAHTARLAR: Array[String] = ["ses", "muzik", "titresim", "az_hareket"]

## `oyun.toml`daki diller; ilki, cihazın dili listede yoksa açılandır.
static var diller: PackedStringArray = ProjectSettings.get_setting("oyun/diller", ["en"])
## Şu an geçerli ayar: kabuk açılışta koyar. Ses, titreşim ve hareket parçaları buraya bakar ki
## oyun ayarı tek tek taşımasın. Kabuksuz koşuda her şey açıktır.
static var gecerli: Ayarlar = Ayarlar.new("")

var ses: bool = true
var muzik: bool = true
var titresim: bool = true
var az_hareket: bool
var dil: String = diller[0]
## Oyuncu az hareketi kendisi seçti mi. Seçmediyse her açılışta cihazın ayarı geçerlidir.
var hareket_secildi: bool = false


## İlk açılışta dil ve az hareket cihazdan gelir.
func _init(cihaz_dili: String, cihaz_az_hareket: bool = false) -> void:
	az_hareket = cihaz_az_hareket
	if cihaz_dili in diller:
		dil = cihaz_dili


func sozluk() -> Dictionary:
	var sonuc: Dictionary = {"dil": dil, "hareket_secildi": hareket_secildi}
	for ad: String in ANAHTARLAR:
		sonuc[ad] = get(ad)
	return sonuc


func yukle(veri: Dictionary) -> void:
	var cihazinki: bool = az_hareket
	for ad: String in ANAHTARLAR:
		if veri.get(ad) is bool:
			set(ad, veri[ad])
	# Eski kayıtta seçim bilgisi yok: açık bırakılmışsa oyuncu seçmiştir.
	hareket_secildi = veri.get("hareket_secildi", veri.get("az_hareket")) == true
	if not hareket_secildi:
		az_hareket = cihazinki
	if veri.get("dil") is String and veri["dil"] in diller:
		dil = veri["dil"]


## Aç-kapa ayarını çevirir; dilde bir öncekine, baştakinden sona geçer.
func degistir(ad: String) -> void:
	if ad == "dil":
		dil = diller[diller.find(dil) - 1]
	elif ad in ANAHTARLAR:
		set(ad, not get(ad))
		hareket_secildi = hareket_secildi or ad == "az_hareket"
