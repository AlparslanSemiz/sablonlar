extends GutTest
## Godot kuralı web kuralıyla aynı mı: altın kayıttaki her tur aynı hamlelerle yeniden oynanır.
## Kendi oyununda `OrnekCekirdek` yerine kendi `WebCekirdegi` sınıfını aç.

const KAYIT: String = "res://tests/veri/web_izi.json"
const TUR: int = 44


func test_kayittaki_her_tur_ayni_oynanir() -> void:
	var kayit: Dictionary = WebIzi.oku(KAYIT)
	var turlar: Array = kayit.get("turlar", [])
	assert_eq(turlar.size(), TUR, "kayıttaki tur sayısı")
	assert_eq(WebIzi.fark(kayit, _ac), "")


func _ac(tohum: int) -> WebCekirdegi:
	return OrnekCekirdek.new(tohum)
