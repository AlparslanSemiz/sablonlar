class_name Gunluk
extends RefCounted
## Günlük turun kaydı: hangi gün oynandı, hangi tur yarım bekliyor. Gün, 1970'ten bu yana kaçıncı
## takvim günü olduğudur; saat ve saat dilimi taşımaz. Kaçan gün sayılmaz, seri tutulmaz.

## Ekrandaki tur günlük değil.
const YOK: int = -1
const GUN_SANIYESI: int = 86400
const HAFTA: int = 7
## 1970-01-01 perşembeydi; hafta pazartesiyle başlar.
const ILK_GUN: int = 3

## Ekrandaki turun günü. Gece yarısını geçen tur başladığı günündür.
var acik_gun: int = YOK
## Gün → oyunun verdiği en iyi sonuç.
var sonuclar: Dictionary[int, int] = {}
## Gün (ya da YOK) → menüye dönünce bekleyen yarım tur.
var _yarim: Dictionary[int, Dictionary] = {}


## `takvim`: cihazın yerel takvimi (`Time.get_date_dict_from_system()`); yalnız yıl, ay, gün okunur.
static func gun_no(takvim: Dictionary) -> int:
	var gun: Dictionary = {"year": takvim["year"], "month": takvim["month"], "day": takvim["day"]}
	return floori(Time.get_unix_time_from_datetime_dict(gun) / float(GUN_SANIYESI))


static func tarih(gun: int) -> Dictionary:
	return Time.get_date_dict_from_unix_time(gun * GUN_SANIYESI)


## 0 pazartesi, 6 pazar.
static func hafta_gunu(gun: int) -> int:
	return posmod(gun + ILK_GUN, HAFTA)


## Günün içinde olduğu ayın bütün günleri.
static func ay(gun: int) -> PackedInt32Array:
	var ilk: int = gun - (tarih(gun)["day"] as int) + 1
	var gunler: PackedInt32Array = [ilk]
	while tarih(gunler[-1] + 1)["day"] != 1:
		gunler.append(gunler[-1] + 1)
	return gunler


## Aynı gün her telefonda ve her Godot sürümünde aynı tohum: SHA-256'nın ilk 60 biti.
static func tohum(gun: int) -> int:
	return ("gunluk:%d" % gun).sha256_text().left(15).hex_to_int()


func oynandi(gun: int) -> bool:
	return gun in sonuclar


## Yeniden oynanan günde iyi olan kalır.
func bitir(sonuc: int) -> void:
	if acik_gun != YOK:
		var onceki: int = sonuclar.get(acik_gun, sonuc)
		sonuclar[acik_gun] = maxi(sonuc, onceki)


## Ekrandaki turu (`simdiki`) kenara koyar, `gun`ün (ya da YOK: sıradan) yarım turunu verir; yoksa
## boş. Geçmiş günün yarım turu bırakılır.
func gec(gun: int, simdiki: Dictionary) -> Dictionary:
	_yarim[acik_gun] = simdiki
	acik_gun = gun
	var yarim: Dictionary = bekleyen(gun)
	for eski: int in _yarim.keys():
		if eski == gun or (gun != YOK and eski != YOK):
			_yarim.erase(eski)
	return yarim


func bekleyen(gun: int) -> Dictionary:
	return _yarim.get(gun, {})


func sozluk() -> Dictionary:
	return {"acik_gun": acik_gun, "sonuclar": sonuclar, "yarim": _yarim}


## Kayıt dışarıdan gelir: tanınmayan ya da yanlış türde olan atlanır.
func yukle(veri: Dictionary) -> void:
	if veri.get("acik_gun") is int:
		acik_gun = veri["acik_gun"]
	_al(veri.get("sonuclar"), TYPE_INT, sonuclar)
	_al(veri.get("yarim"), TYPE_DICTIONARY, _yarim)


func _al(kaynak: Variant, tur: int, hedef: Dictionary) -> void:
	if not kaynak is Dictionary:
		return
	var gelen: Dictionary = kaynak
	for gun: Variant in gelen:
		if gun is int and typeof(gelen[gun]) == tur:
			hedef[gun] = gelen[gun]
