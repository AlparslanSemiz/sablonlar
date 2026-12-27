class_name Ceviri
extends RefCounted
## Metin tablosunu Godot'nun çevirisine ekler: `{"ANAHTAR": {"tr": "…", "en": "…"}}`. Sonra düğme ve
## yazıda anahtar, betikte `tr("ANAHTAR")` kullanılır. Kabuk ve oyun kendi tablosunu ekler.

static var _diller: Dictionary[String, Translation] = {}


static func ekle(tablo: Dictionary[String, Dictionary]) -> void:
	for dil: String in Ayarlar.diller:
		if dil not in _diller:
			_diller[dil] = Translation.new()
			_diller[dil].locale = dil
			TranslationServer.add_translation(_diller[dil])
		for anahtar: String in tablo:
			var metin: String = tablo[anahtar][dil]
			_diller[dil].add_message(anahtar, metin)
