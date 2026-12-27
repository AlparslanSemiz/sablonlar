class_name KayitSirasi
extends RefCounted
## Hamle bildirimlerini birleştirir: ilki hemen, art arda gelenler en sık `ARA`da bir kaydedilir.

## Saniye; oyun çökerse en çok bu kadarlık hamle gider.
const ARA: float = 0.25

var _bekliyor: bool = false
var _kalan: float


func bildir() -> void:
	_bekliyor = true


## Hangi nedenle olursa olsun kayıt yazıldı; bekleyen bildirim de onun içindedir.
func yazildi() -> void:
	_bekliyor = false
	_kalan = ARA


## Her karede sorulur: şimdi kaydedilsin mi.
func sira_geldi(gecen: float) -> bool:
	_kalan -= gecen
	return _bekliyor and _kalan <= 0.0
