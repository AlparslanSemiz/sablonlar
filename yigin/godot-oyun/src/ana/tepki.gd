class_name Tepki
extends Node2D
## Oyunun olaylarını sese, taneye, titreşime ve sarsıntıya çevirir. Yalnız yer ve renk alır, kural
## bilmez; ayara uymak efektin, ses yolunun ve Titretici'nin işidir.

const PALET: KabukPaleti = preload("res://src/ana/palet.tres")
const PAT: AudioStream = preload("res://varlik/ses/pop.wav")
const REKOR: AudioStream = preload("res://varlik/ses/highscore.wav")
## Bu kadar taş birden patlarsa ekran da oynar.
const BUYUK: int = 5
const NOKTA_OMRU: float = 3.0

var _kirik: JuiceeBurstEffect = JuiceeBurstEffect.new()
var _halka: JuiceeImpactRingEffect = JuiceeImpactRingEffect.new()
var _sarsinti: JuiceeShakeEffect = JuiceeShakeEffect.new()
var _konfeti: JuiceeConfettiEffect = JuiceeConfettiEffect.new()


func _ready() -> void:
	_kirik.amount = 8
	_kirik.speed = 230.0
	_kirik.lifetime = 0.6
	_kirik.particle_shape = JuiceeBurstEffect.ParticleShape.SQUARE
	_kirik.gravity = Vector2(0.0, 700.0)
	_kirik.spin_degrees = 400.0
	_kirik.particle_scale = 1.5
	_halka.radius = 60.0
	_halka.expand = 2.0
	_halka.spikes = 0
	_halka.duration = 0.35
	_sarsinti.duration = 0.25
	_konfeti.amount = 45
	_konfeti.speed = 620.0
	_konfeti.spread = 24.0
	_konfeti.lifetime = 2.0
	_konfeti.gravity = Vector2(0.0, 520.0)
	_konfeti.air_drag = 120.0
	_konfeti.piece_shape = JuiceeConfettiEffect.PieceShape.RECT
	_konfeti.colors = PALET.renkler


## Büyük grup daha tiz çalar, daha çok titretir.
func patlat(yerler: Array[Vector2], renk: Color) -> void:
	KabukSesi.cal(PAT, Ezgi.perde(yerler.size() - 2))
	Titretici.vur(8 + 2 * mini(yerler.size(), 10))
	_kirik.color = renk.lightened(0.1)
	var orta: Vector2 = Vector2.ZERO
	for yer: Vector2 in yerler:
		_kirik.apply(_nokta(yer))
		orta += yer / yerler.size()
	if yerler.size() >= BUYUK:
		_halka.color = renk.lightened(0.4)
		_halka.apply(_nokta(orta))
		_sarsinti.intensity = yerler.size() * 1.2
		_sarsinti.apply(self)


## İki alt köşeden kâğıt fıskiyesi.
func kutla(alan: Rect2) -> void:
	KabukSesi.cal(REKOR)
	Titretici.vur(30, 0.6)
	for yan: float in [-1.0, 1.0]:
		_konfeti.direction = Vector2(-yan * 0.45, -1.0)
		_konfeti.apply(_nokta(Vector2(alan.get_center().x + yan * alan.size.x * 0.5, alan.end.y)))


## Efektin çıkış noktası; efekt bitince gider.
func _nokta(yer: Vector2) -> Node2D:
	var nokta: Node2D = Node2D.new()
	nokta.position = yer
	add_child(nokta)
	get_tree().create_timer(NOKTA_OMRU).timeout.connect(nokta.queue_free)
	return nokta
