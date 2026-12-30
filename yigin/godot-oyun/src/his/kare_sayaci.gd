class_name KareSayaci
extends Node
## Deneme paketinde kare sürelerini logcat'e döker: `OLCUM ` satırları. İlk satır açılış
## takılmasıdır, sonra her `PENCERE` karede bir özet; `an` en uzun karenin uygulama açıldıktan kaç
## saniye sonra olduğudur. Yayın paketinde kendini siler.

const PENCERE: int = 600
const ACILIS: int = 60

var ozet: KareOzeti = KareOzeti.new()
var _acilis_yazildi: bool = false
var _son: int = 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if not OS.is_debug_build():
		queue_free()


## Motorun verdiği süre yumuşatılmıştır; takılmayı saat gösterir.
func _process(_gecen: float) -> void:
	var simdi: int = Time.get_ticks_usec()
	if _son > 0:
		ozet.ekle((simdi - _son) / 1000.0, "%.1fsn" % (simdi / 1000000.0))
	_son = simdi
	if ozet.adet() == (PENCERE if _acilis_yazildi else ACILIS):
		print("OLCUM %s %s" % ["oyun" if _acilis_yazildi else "acilis", ozet.metin()])
		_acilis_yazildi = true
		ozet = KareOzeti.new()
