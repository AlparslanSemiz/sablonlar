class_name HataDinleyici
extends Logger
## Motorun ve oyunun hatalarını cihazdaki küçük bir dosyada tutar; hiçbir yere göndermez.
## Motor bunu her iş parçacığından çağırabilir. Sürüm paketi betik hatasını
## bildirmez: boş nesnede çağrı çöker (mağazanın çökme raporu gösterir), dizi sınırını aşmak sessiz
## geçer. Beklenmeyen durumu oyun `push_error` ile kendisi söyler.

const TURLER: Dictionary[int, String] = {
	ERROR_TYPE_ERROR: "HATA",
	ERROR_TYPE_WARNING: "UYARI",
	ERROR_TYPE_SCRIPT: "BETIK",
	ERROR_TYPE_SHADER: "SHADER",
}
## İzin en üstteki kaç çağrısı yazılır.
const IZ: int = 3

var _yol: String
var _surum: String
var _kayit: HataKaydi
var _kilit: Mutex = Mutex.new()
## Yazarken çıkan hata yeniden buraya düşmesin.
var _yaziyor: bool = false


func _init(yol: String, surum: String) -> void:
	_yol = yol
	_surum = surum
	_kayit = HataKaydi.coz(
		FileAccess.get_file_as_string(yol) if FileAccess.file_exists(yol) else ""
	)


## Dinlemeye başlar; bırakmak için `OS.remove_logger`.
static func kur(yol: String) -> HataDinleyici:
	var surum: String = ProjectSettings.get_setting("application/config/version")
	var dinleyici: HataDinleyici = HataDinleyici.new(yol, surum)
	OS.add_logger(dinleyici)
	return dinleyici


func metin() -> String:
	_kilit.lock()
	var sonuc: String = _kayit.metin()
	_kilit.unlock()
	return sonuc


# gdlint: disable=function-arguments-number
func _log_error(
	islev: String,
	dosya: String,
	satir: int,
	kod: String,
	neden: String,
	_editore: bool,
	tur: int,
	izler: Array[ScriptBacktrace]
) -> void:
	var ne: String = neden if not neden.is_empty() else kod
	_yaz(
		"%s %s %s @ %s" % [_surum, TURLER[tur], ne, _yer(izler, "%s:%d %s" % [dosya, satir, islev])]
	)


# gdlint: enable=function-arguments-number


## Betikteki yer; iz yoksa motorun söylediği.
func _yer(izler: Array[ScriptBacktrace], motorda: String) -> String:
	var yerler: PackedStringArray = []
	for iz: ScriptBacktrace in izler:
		for sira: int in mini(IZ, iz.get_frame_count()):
			var yer: Array = [iz.get_frame_file(sira), iz.get_frame_line(sira)]
			yer.append(iz.get_frame_function(sira))
			yerler.append("%s:%d %s" % yer)
	return motorda if yerler.is_empty() else " < ".join(yerler)


func _yaz(ham: String) -> void:
	_kilit.lock()
	if not _yaziyor:
		_yaziyor = true
		if _kayit.ekle(ham):
			DirAccess.make_dir_recursive_absolute(_yol.get_base_dir())
			var dosya: FileAccess = FileAccess.open(_yol, FileAccess.WRITE)
			if dosya != null:
				dosya.store_string(_kayit.metin())
		_yaziyor = false
	_kilit.unlock()
