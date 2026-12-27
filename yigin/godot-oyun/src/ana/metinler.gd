class_name Metinler
extends RefCounted
## Oyunun metinleri; biçimi ve kullanımı `src/kabuk/ceviri.gd`de.

const TABLO: Dictionary[String, Dictionary] = {
	"PUAN": {"tr": "Puan %d", "en": "Score %d"},
	"KALAN_HAMLE": {"tr": "Kalan hamle %d", "en": "Moves left %d"},
	"TUR_BITTI": {"tr": "Tur bitti, rekor %d", "en": "Round over, best %d"},
	"YENI_TUR": {"tr": "Yeni tur", "en": "New round"},
}
