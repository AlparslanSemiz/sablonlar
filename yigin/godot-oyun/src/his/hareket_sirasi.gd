class_name HareketSirasi
extends RefCounted
## Tahta canlandırmalarının sırası: yeni hareket süren bitince başlar, `bitir` hepsini sonuna
## götürür ki oyuncu beklemeden oynayabilsin. Az harekette her şey yerine ışınlanır.

## `bitir`in tek adımda atladığı süre; hiçbir hareket bu kadar sürmez.
const SONUNA: float = 60.0

var _sahibi: Node
var _hareketler: Array[Tween] = []
## Son hareketin biteceği an, `_saat`e göre.
var _bitis: float = 0.0


func _init(sahibi: Node) -> void:
	_sahibi = sahibi


## Yeni hareket: parçaları birlikte yürür, hepsi en az `gecikme()` kadar bekler.
func ac() -> Tween:
	var hareket: Tween = _sahibi.create_tween().set_parallel()
	_hareketler.append(hareket)
	return hareket


## Süren hareketin kalanı, saniye.
func gecikme() -> float:
	return maxf(_bitis - _saat(), 0.0)


## Açılan hareketin parçaları kuruldu; `an`, bittiği saniyedir (gecikme dahil).
func kapat(an: float) -> void:
	_bitis = _saat() + an
	if Ayarlar.gecerli.az_hareket:
		bitir()


func bitir() -> void:
	for hareket: Tween in _hareketler:
		if hareket.is_valid():
			hareket.custom_step(SONUNA)
			hareket.kill()
	_hareketler.clear()
	_bitis = 0.0


func mesgul() -> bool:
	return _saat() < _bitis


## Duraklatınca da yürür: duran hareketin ardına eklenen en çok erken başlar.
func _saat() -> float:
	return Time.get_ticks_msec() / 1000.0
