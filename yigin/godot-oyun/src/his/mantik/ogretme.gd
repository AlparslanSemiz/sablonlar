class_name Ogretme
extends RefCounted
## İlk turun öğretme adımları. Adımlar oyunun verisidir; her adım bir ipucu gösterir ve oyunun
## bildirdiği bir olayla geçilir. Ekranı bilmez: ipucunun yerini oyun bulur.

## `{"ipucu": &"…", "olay": &"…"}` dizisi. `ipucu`: oyunun el ipucuna vereceği hedefin adı.
var adimlar: Array[Dictionary]
## Kaçıncı adımda; kayda yazılır.
var sira: int


func _init(adimlari: Array[Dictionary], baslangic: int) -> void:
	adimlar = adimlari
	sira = clampi(baslangic, 0, adimlar.size())


func bitti_mi() -> bool:
	return sira >= adimlar.size()


## Şimdi gösterilecek ipucunun adı; bittiyse boş.
func ipucu() -> StringName:
	return &"" if bitti_mi() else adimlar[sira]["ipucu"]


## Oyunda olan şey; adımın beklediği buysa sonraki adıma geçer.
func oldu(olay: StringName) -> void:
	if not bitti_mi() and adimlar[sira]["olay"] == olay:
		sira += 1


func bitir() -> void:
	sira = adimlar.size()
