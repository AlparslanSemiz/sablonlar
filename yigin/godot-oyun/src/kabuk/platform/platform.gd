class_name Platform
extends RefCounted
## Telefonun oyuna sunduğu pencereler. Oyun eklentiyi tanımaz; parça kapalıysa ve bilgisayarda
## hiçbir şey olmaz, `false` döner. Pencerenin sonucu beklenmez.

var _paylasma: PlatformArkasi
var _degerlendirme: PlatformArkasi


func _init(paylasma: PlatformArkasi, degerlendirme: PlatformArkasi) -> void:
	_paylasma = paylasma if paylasma != null else PlatformArkasi.new()
	_degerlendirme = degerlendirme if degerlendirme != null else PlatformArkasi.new()


static func ac() -> Platform:
	return Platform.new(
		Parcalar.ac("paylasma") as PlatformArkasi, Parcalar.ac("degerlendirme") as PlatformArkasi
	)


## Mağazanın değerlendirme penceresi; açılıp açılmadığını mağaza belirler ve söylemez.
func degerlendirme_iste() -> bool:
	return _degerlendirme.degerlendirme_iste()


func paylas(metin: String, gorsel_yolu: String = "") -> bool:
	return _paylasma.paylas(metin, gorsel_yolu)
