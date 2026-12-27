class_name KabukMetinleri
extends RefCounted
## Kabuğun metinleri. Yeni dil: Ayarlar.DILLER'e kodu, buraya sütunu, DIL_ADI'na kendi adı.

const DIL_ADI: Dictionary[String, String] = {"tr": "Türkçe", "en": "English"}
const TABLO: Dictionary[String, Dictionary] = {
	"KABUK_OYNA": {"tr": "Oyna", "en": "Play"},
	"KABUK_DEVAM_ET": {"tr": "Devam et", "en": "Continue"},
	"KABUK_DURAKLATILDI": {"tr": "Duraklatıldı", "en": "Paused"},
	"KABUK_DURAKLAT": {"tr": "Duraklat", "en": "Pause"},
	"KABUK_DEVAM": {"tr": "Devam", "en": "Resume"},
	"KABUK_BASTAN": {"tr": "Baştan başla", "en": "Restart"},
	"KABUK_AYARLAR": {"tr": "Ayarlar", "en": "Settings"},
	"KABUK_MENU": {"tr": "Menü", "en": "Menu"},
	"KABUK_GERI": {"tr": "Geri", "en": "Back"},
	"KABUK_ONAY_BASLIK": {"tr": "Baştan başlansın mı?", "en": "Restart?"},
	"KABUK_ONAY_METIN": {"tr": "Bu turdaki ilerlemen silinir.", "en": "You will lose this round."},
	"KABUK_VAZGEC": {"tr": "Vazgeç", "en": "Cancel"},
	"KABUK_SES": {"tr": "Ses", "en": "Sound"},
	"KABUK_MUZIK": {"tr": "Müzik", "en": "Music"},
	"KABUK_TITRESIM": {"tr": "Titreşim", "en": "Vibration"},
	"KABUK_AZ_HAREKET": {"tr": "Az hareket", "en": "Reduce motion"},
	"KABUK_DIL": {"tr": "Dil", "en": "Language"},
}
