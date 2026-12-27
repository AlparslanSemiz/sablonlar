class_name Tepki
extends Node2D
## Oyunun olaylarını sese, taneye, titreşime ve sarsıntıya çevirir. Yalnız yer ve renk alır, kural
## bilmez; ayarlara uymak `src/his` parçalarının işidir.

const PALET: KabukPaleti = preload("res://src/ana/palet.tres")
## Bu kadar taş birden patlarsa ekran da oynar.
const BUYUK: int = 5

static var _pat: AudioStreamWAV
static var _fanfar: AudioStreamWAV

var _ses: SesHavuzu = SesHavuzu.new()
var _sacinti: Sacinti = Sacinti.new()
var _sarsinti: Sarsinti = Sarsinti.new()
var _kirik: SacintiBicimi = SacintiBicimi.new()
var _konfeti: SacintiBicimi = SacintiBicimi.new()


func _ready() -> void:
	add_child(_ses)
	add_child(_sacinti)
	_konfeti.renkler = PALET.renkler
	_konfeti.hiz = Vector2(180.0, 520.0)
	_konfeti.yayilma = 1.2
	_konfeti.omur = Vector2(0.8, 1.4)
	_konfeti.gecikme = 0.15
	if _pat == null:
		_pat = SesUretici.ton(420.0, 560.0, 0.16)
		_fanfar = SesUretici.akor([523.25, 659.25, 783.99], 0.6)


## Büyük grup daha tiz çalar, daha çok titretir.
func patlat(yerler: Array[Vector2], renk: Color) -> void:
	_ses.cal(_pat, Ezgi.perde(yerler.size() - 2), 0.6)
	Titretici.vur(8 + 2 * mini(yerler.size(), 10))
	_kirik.renkler = [renk, renk.lightened(0.3)]
	for yer: Vector2 in yerler:
		_sacinti.sac(yer, 5, _kirik)
	if yerler.size() >= BUYUK:
		_sarsinti.sars(yerler.size() * 0.08)


func kutla(yer: Vector2) -> void:
	_ses.cal_tam(_fanfar, 1.0, 0.7)
	Titretici.vur(30, 0.6)
	_sacinti.sac(yer, 60, _konfeti)


## Sarsıntının bu karedeki payı; sahne parçasının yerine eklenir.
func kayma(gecen: float) -> Vector2:
	return _sarsinti.ilerle(gecen)
