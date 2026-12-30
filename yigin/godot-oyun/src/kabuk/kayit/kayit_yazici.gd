class_name KayitYazici
extends RefCounted
## Hamle kaydının disk işini arka iş parçacığına verir ki kare takılmasın. Aynı anda tek yazım
## vardır; doğrudan yazan önce onu bekler, böylece eski durum yenisinin üstüne yazılmaz.

var _kayit: Kayit
var _is: int
var _surer: bool
var _yazildi: bool


func _init(kayit: Kayit) -> void:
	_kayit = kayit


func yaz(veri: Dictionary) -> bool:
	bekle()
	return _kayit.yaz(veri)


## Veri burada pakete çevrilir: oyun sonra değiştirse de yazılan bu andır.
func arkada_yaz(veri: Dictionary) -> void:
	bekle()
	var paket: PackedByteArray = _kayit.paketle(veri)
	_surer = true
	_is = WorkerThreadPool.add_task(func() -> void: _yazildi = _kayit.paketi_yaz(paket))


func yaziyor() -> bool:
	return _surer


## Arkadaki yazım bitti, sonucu `bekle` ile alınabilir.
func bitti() -> bool:
	return _surer and WorkerThreadPool.is_task_completed(_is)


## Arkadaki yazımı bitirir; son yazımın sonucunu döner. Nesne bırakılmadan önce çağrılır.
func bekle() -> bool:
	if _surer:
		WorkerThreadPool.wait_for_task_completion(_is)
		_surer = false
	return _yazildi
