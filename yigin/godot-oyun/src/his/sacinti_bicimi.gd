class_name SacintiBicimi
extends Resource
## Bir serpintinin tarifi. Oyun sabit olarak yazar (`SacintiBicimi.new()`) ya da `.tres` verir.
## `Vector2` olan değerler en az ve en çoktur; her tane arasından rastgele alır.

@export var renkler: Array[Color] = [Color.WHITE]
## Boşsa yumuşak kenarlı yuvarlak. Bütün taneler tek çizim çağrısında gitsin diye tek resimdir.
@export var resim: Texture2D
@export var boy: Vector2 = Vector2(6.0, 12.0)
@export var hiz: Vector2 = Vector2(80.0, 240.0)
@export var omur: Vector2 = Vector2(0.4, 0.8)
## Saniyede artan düşme hızı; eksiyse yükselir.
@export var agirlik: float = 600.0
@export var donus: Vector2 = Vector2.ZERO
## Fırladığı yön ve onun iki yanına açılma (radyan). `PI` her yana demektir.
@export var yon: float = -PI / 2.0
@export var yayilma: float = PI
## Verilen yerin çevresinde bu yarıçapa dağılarak çıkar.
@export var dagilma: float = 0.0
## Taneler bu kadar saniyeye yayılarak çıkar.
@export var gecikme: float = 0.0
