class_name KabukPaleti
extends Resource
## Oyunun ve kabuğun ortak renkleri; oyun `src/ana/palet.tres`te verir.

@export var perde: Color = Color(0.04, 0.05, 0.08, 0.72)
@export var panel: Color = Color("1d2536")
@export var dugme: Color = Color("35456a")
@export var vurgu: Color = Color("f3a712")
@export var vurgu_yazisi: Color = Color("1b1406")
@export var yazi: Color = Color("f4f1ea")
## Oyunun kendi renkleri: taş, konfeti.
@export var renkler: Array[Color] = [Color.WHITE]
## Boşsa Godot'nun yazı tipi.
@export var yazi_tipi: Font
