class_name KabukAkisi
extends RefCounted
## Hangi ekran açık: alttan üste bir yığın. Geçersiz istek yok sayılır, `false` döner.

enum Ekran { MENU, OYUN, DURAKLAT, AYARLAR, ONAY }

var _yigin: Array[Ekran] = [Ekran.MENU]


## İlk açılışta menü atlanır, oyun doğrudan başlar.
func _init(ilk_acilis: bool) -> void:
	if ilk_acilis:
		_yigin = [Ekran.OYUN]


func ustte() -> Ekran:
	return _yigin[-1]


func oynaniyor() -> bool:
	return ustte() == Ekran.OYUN


## Menüde ya da menüden açılan bir panelde.
func menude() -> bool:
	return _yigin[0] == Ekran.MENU


func oyna() -> bool:
	return _gec(Ekran.MENU, [Ekran.OYUN])


func duraklat() -> bool:
	return _gec(Ekran.OYUN, [Ekran.OYUN, Ekran.DURAKLAT])


func devam() -> bool:
	return _gec(Ekran.DURAKLAT, [Ekran.OYUN])


func menuye() -> bool:
	return _gec(Ekran.DURAKLAT, [Ekran.MENU])


func onay_iste() -> bool:
	return _gec(Ekran.DURAKLAT, [Ekran.OYUN, Ekran.DURAKLAT, Ekran.ONAY])


func onayla() -> bool:
	return _gec(Ekran.ONAY, [Ekran.OYUN])


## Ayarlar menüden de duraklatınca da açılır; kapanınca geldiği yere döner.
func ayarlar() -> bool:
	if ustte() not in [Ekran.MENU, Ekran.DURAKLAT]:
		return false
	_yigin.append(Ekran.AYARLAR)
	return true


## Geri hareketi: oyunda duraklatır, panelde bir geri gider. `false`: ana menüde, uygulama kapanır.
func geri() -> bool:
	if ustte() == Ekran.MENU:
		return false
	if not duraklat():
		_yigin.pop_back()
	return true


func _gec(nereden: Ekran, yeni: Array[Ekran]) -> bool:
	if ustte() != nereden:
		return false
	_yigin = yeni
	return true
