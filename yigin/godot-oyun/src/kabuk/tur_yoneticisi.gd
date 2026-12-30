class_name TurYoneticisi
extends RefCounted
## Ekrandaki tur ile kenarda bekleyen yarım tur: sıradan tur ve günün turu birbirini silmez.

const SIRADAN: int = Gunluk.YOK

var gunluk: Gunluk = Gunluk.new()
## Cihazın yerel tarihi; test değiştirir.
var tarih_oku: Callable = Time.get_date_dict_from_system

var _oyun: KabukOyunu
## Oyunda sürdürülebilir bir tur açıldı mı.
var _var: bool = false


func _init(oyun: KabukOyunu) -> void:
	_oyun = oyun


func bugun() -> int:
	var tarih: Dictionary = tarih_oku.call()
	return Gunluk.gun_no(tarih)


## Yarım turun durumu; sürdürülecek tur yoksa boş.
func durum() -> Dictionary:
	return _oyun.durum() if _var else {}


func yarim(gun: int) -> bool:
	return not (durum() if gunluk.acik_gun == gun else gunluk.bekleyen(gun)).is_empty()


## Boş ya da oyunun kabul etmediği durumda tur açılmaz, `false` döner.
func surdur(durumu: Dictionary) -> bool:
	_var = not durumu.is_empty() and _oyun.surdur(durumu)
	return _var


## Ekrandaki türden sıfırdan tur.
func yeni() -> void:
	if gunluk.acik_gun == SIRADAN:
		_oyun.baslat()
	else:
		_oyun.gunluk_baslat(Gunluk.tohum(gunluk.acik_gun))
	_var = true


## `gun`ün turunu (SIRADAN: sıradan turu) ekrana getirir: yarım kalmışsa sürer, yoksa yenisi başlar.
func gec(gun: int) -> void:
	if gunluk.acik_gun != gun:
		surdur(gunluk.gec(gun, durum()))
	if durum().is_empty():
		yeni()


## Oyunun kendi "yeni tur" düğmesi: bitmiş günün turundan sonra sıradan tur açılır, bitmemişse aynı
## gün baştan başlar.
func yeni_istendi() -> void:
	if gunluk.oynandi(gunluk.acik_gun):
		gec(SIRADAN)
	else:
		yeni()
