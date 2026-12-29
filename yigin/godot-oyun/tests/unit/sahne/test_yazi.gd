extends GutTest
## Oyunun yazı tipinde eksik harfi cihaz kendi yazısıyla çizer: her telefonda başka görünür, webde
## kutu çıkar. Oyun iki dilliyken de bütün hedef diller denetlenir ki yazı sonradan değişmesin.

const HARFLER: Dictionary[String, String] = {
	"en":
	"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;!?'\"()[]%&+-/×…–—’‘“”",
	"tr": "ÇĞİÖŞÜçğıöşüÂÎÛâîû",
	"de": "ÄÖÜäöüß„“‚‘",
	"pt-BR": "ÁÂÃÀÇÉÊÍÓÔÕÚáâãàçéêíóôõúªº",
	"es": "ÁÉÍÑÓÚÜáéíñóúü¡¿",
	"fr": "ÀÂÆÇÉÈÊËÎÏÔŒÙÛÜŸàâæçéèêëîïôœùûüÿ«»",
	"pl": "ĄĆĘŁŃÓŚŹŻąćęłńóśźż„”",
}


func _yazi() -> Font:
	return Tepki.PALET.yazi_tipi if Tepki.PALET.yazi_tipi != null else ThemeDB.fallback_font


func _eksikler(yazi: Font, metin: String) -> String:
	var eksik: String = ""
	for harf: String in metin:
		if harf not in " \n\t" and harf not in eksik and not yazi.has_char(harf.unicode_at(0)):
			eksik += harf
	return eksik


func test_her_dilin_harfi_oyunun_yazisindadir() -> void:
	for dil: String in HARFLER:
		assert_eq(_eksikler(_yazi(), HARFLER[dil]), "", "%s: yazı tipinde olmayan harfler" % dil)


func test_ekrandaki_her_metnin_harfi_yazidadir() -> void:
	for tablo: Dictionary in [Metinler.TABLO, KabukMetinleri.TABLO]:
		for anahtar: String in tablo:
			var metin: String = "".join((tablo[anahtar] as Dictionary).values())
			assert_eq(_eksikler(_yazi(), metin), "", anahtar)


func test_eksik_harf_gorulur() -> void:
	assert_eq(_eksikler(_yazi(), "a\U01F9FFa"), "\U01F9FF")
