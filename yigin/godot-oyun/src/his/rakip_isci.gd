class_name RakipIsci
extends Node
## Bilgisayar rakibini ekranı dondurmadan düşündürür: aramayı ayrı iş parçacığında, iş parçacığı
## olmayan webde kareler arasında dilim dilim koşar. İki yol da aynı hamleyi verir.

signal karar(hamle: int)

## Çok hızlı oynarsa hamlesi gözden kaçar.
const EN_AZ: float = 0.5
## Dilimli hesabın bir karede aldığı süre ve saate bakmadan baktığı tahta sayısı.
const DILIM_MS: int = 6
const DILIM_TAHTA: int = 20

var parcacikli: bool = OS.has_feature("threads")

## Kararı beklenen arama; yoksa null.
var _arama: Arama
var _is: int = -1
var _gecen: float


func _exit_tree() -> void:
	vazgec()


func _process(gecen: float) -> void:
	if _arama == null:
		return
	_gecen += gecen
	if _is < 0:
		_dilimle()
	elif not WorkerThreadPool.is_task_completed(_is):
		return
	if _arama.bitti and _gecen >= EN_AZ:
		var hamle: int = _arama.secilen
		vazgec()
		karar.emit(hamle)


func dusunuyor() -> bool:
	return _arama != null


## `baslat`ılmış aramayı alır; karar gelene ya da `vazgec`e dek ona başkası dokunmaz.
func dusun(arama: Arama) -> void:
	vazgec()
	_arama = arama
	_gecen = 0.0
	if parcacikli:
		_is = WorkerThreadPool.add_task(func() -> void: arama.adim(Arama.SONSUZ))


## Süren hesabı atar; sonucu yayılmaz. Bütçe sıfırlandığı için bekleme bir adımdan kısadır.
func vazgec() -> void:
	if _arama == null:
		return
	_arama.dur()
	if _is >= 0:
		WorkerThreadPool.wait_for_task_completion(_is)
	_is = -1
	_arama = null


func _dilimle() -> void:
	var son: int = Time.get_ticks_msec() + DILIM_MS
	while not _arama.adim(DILIM_TAHTA) and Time.get_ticks_msec() < son:
		pass
