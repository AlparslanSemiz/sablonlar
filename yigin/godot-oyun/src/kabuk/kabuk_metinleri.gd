class_name KabukMetinleri
extends RefCounted
## Kabuğun metinleri. Yeni dil: `oyun.toml`a kodu, buraya sütunu, DIL_ADI'na kendi adı.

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
	"KABUK_TESEKKUR": {"tr": "Teşekkürler", "en": "Credits"},
	"KABUK_SORUN": {"tr": "Sorun bildir", "en": "Report a problem"},
	"KABUK_SORUN_METIN":
	{
		"tr":
		"Son hataların kaydı kopyalanır, bize yapıştırıp gönderebilirsin. Kendiliğinden gönderilmez.",
		"en":
		"This copies the latest errors, so you can paste and send them to us. Nothing is sent by itself.",
	},
	"KABUK_KOPYALA": {"tr": "Kopyala", "en": "Copy"},
	"KABUK_KOPYALANDI": {"tr": "Kopyalandı", "en": "Copied"},
	"KABUK_PAYLAS": {"tr": "Paylaş", "en": "Share"},
	"KABUK_GUNLUK": {"tr": "Günün turu", "en": "Daily round"},
	"KABUK_GUNLUK_OYNA": {"tr": "Bugünü oyna", "en": "Play today"},
	"KABUK_GUNLUK_YENIDEN": {"tr": "Yeniden oyna", "en": "Play again"},
}
