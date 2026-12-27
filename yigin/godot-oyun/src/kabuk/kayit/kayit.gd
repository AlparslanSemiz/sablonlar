class_name Kayit
extends RefCounted
## Tek kayıt dosyası. Yeni kayıt önce geçici dosyaya yazılıp geri okunur, sonra eskisi yedeğe,
## yenisi yerine geçer; hangi adımda kesilirse kesilsin en az bir sağlam dosya kalır.

var _yol: String
var _gecici: String
var _yedek: String
## Okunamayan dosya silinmez, buraya ayrılır.
var _bozuk: String
var _surum: int
var _goc: Callable


func _init(yol: String, surum: int, goc: Callable) -> void:
	_yol = yol
	_gecici = "%s.gecici" % yol
	_yedek = "%s.yedek" % yol
	_bozuk = "%s.bozuk" % yol
	_surum = surum
	_goc = goc


## Asıl dosya; o yoksa ya da bozuksa yarıda kalan yeni kayıt, sonra yedek. Hiçbiri yoksa boş.
func oku() -> Dictionary:
	for yol: String in [_yol, _gecici, _yedek]:
		var veri: Dictionary = _ac(yol)
		if not veri.is_empty():
			return veri
	return {}


## Yazılamazsa `false`; eldeki kayıt yerinde kalır.
func yaz(veri: Dictionary) -> bool:
	return paketi_yaz(paketle(veri))


func paketle(veri: Dictionary) -> PackedByteArray:
	return KayitBicimi.paketle(veri.merged({"surum": _surum}, true))


func paketi_yaz(paket: PackedByteArray) -> bool:
	if FileAccess.get_file_as_bytes(_yol) == paket:
		return true  # değişmedi: yedek bir önceki kayıt olarak kalsın
	_yarim_kalani_tamamla()
	if not _dosyaya_yaz(_gecici, paket):
		return false
	if FileAccess.file_exists(_yol):
		var nereye: String = _bozuk if _ac(_yol).is_empty() else _yedek
		if DirAccess.rename_absolute(_yol, nereye) != OK:
			return false
	return DirAccess.rename_absolute(_gecici, _yol) == OK


## Eskisi yedeğe geçmiş, yenisi yerine geçememişse geçici dosya tek yeni kayıttır; ezilmesin.
func _yarim_kalani_tamamla() -> void:
	if not FileAccess.file_exists(_yol) and not _ac(_gecici).is_empty():
		DirAccess.rename_absolute(_gecici, _yol)


func _ac(yol: String) -> Dictionary:
	var veri: Dictionary = KayitBicimi.coz(FileAccess.get_file_as_bytes(yol))  # dosya yoksa boş
	return KayitBicimi.yukselt(veri, _surum, _goc)


func _dosyaya_yaz(yol: String, paket: PackedByteArray) -> bool:
	DirAccess.make_dir_recursive_absolute(yol.get_base_dir())
	var dosya: FileAccess = FileAccess.open(yol, FileAccess.WRITE)
	if dosya == null:
		return false
	dosya.store_buffer(paket)
	dosya.close()
	return FileAccess.get_file_as_bytes(yol) == paket
