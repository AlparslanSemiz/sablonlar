class_name PlatformArkasi
extends RefCounted
## Paylaşma ve değerlendirme eklentilerini saran parçaların tabanı; kendisi boştur. Her parça
## kendi işlevini yazar: `src/parcalar/paylasma/paylasma.gd`, `src/parcalar/degerlendirme/…`.


func degerlendirme_iste() -> bool:
	return false


func paylas(_metin: String, _gorsel_yolu: String) -> bool:
	return false
