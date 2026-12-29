class_name KipSecici
extends HBoxContainer
## Yan yana kip düğmeleri (iki kişi, kolay, orta, zor): biri hep seçilidir. Kipin ne demek olduğunu
## oyun bilir; burada yalnız sırası vardır.

signal secildi(sira: int)

const YAZI: int = 18


## `anahtarlar` çeviri anahtarıdır; düğmenin düğüm adı da odur.
func kur(anahtarlar: Array[String], palet: KabukPaleti) -> void:
	for sira: int in anahtarlar.size():
		var dugme: OyunDugmesi = OyunDugmesi.new()
		dugme.name = anahtarlar[sira]
		dugme.text = anahtarlar[sira]
		dugme.toggle_mode = true
		dugme.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		dugme.add_theme_font_size_override("font_size", YAZI)
		dugme.pressed.connect(_on_basildi.bind(sira))
		add_child(dugme)
		dugme.boya(palet)


## Seçiliyi gösterir, `secildi` yaymaz.
func goster(secili: int) -> void:
	for sira: int in get_child_count():
		(get_child(sira) as OyunDugmesi).set_pressed_no_signal(sira == secili)


## Seçiliye yeniden basmak onu bırakmaz, kipi de baştan başlatmaz.
func _on_basildi(sira: int) -> void:
	var yeni: bool = (get_child(sira) as OyunDugmesi).button_pressed
	goster(sira)
	if yeni:
		secildi.emit(sira)
