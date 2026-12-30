extends GutTest

var _yol: String = "user://deneme/yazici-%d.kbk" % OS.get_process_id()
var _yazici: KayitYazici


func _kayit() -> Kayit:
	return Kayit.new(_yol, 1, func(_e: int, v: Dictionary) -> Dictionary: return v)


func before_each() -> void:
	_yazici = KayitYazici.new(_kayit())


func after_each() -> void:
	_yazici.bekle()
	for ek: String in ["", ".gecici", ".yedek", ".bozuk"]:
		DirAccess.remove_absolute(_yol + ek)


func test_arkada_yazilan_kayit_okunur() -> void:
	assert_false(_yazici.yaziyor())
	assert_false(_yazici.bitti(), "başlamayan yazım bitmez")
	_yazici.arkada_yaz({"n": 1})
	assert_true(_yazici.yaziyor())
	var son: int = Time.get_ticks_msec() + 5000
	while not _yazici.bitti() and Time.get_ticks_msec() < son:
		OS.delay_msec(1)
	assert_true(_yazici.bitti())
	assert_true(_yazici.bekle())
	assert_false(_yazici.yaziyor())
	assert_eq(_kayit().oku(), {"n": 1, "surum": 1})


func test_yazilan_cagri_anindaki_durumdur() -> void:
	var taslar: Array[int] = [1, 2]
	_yazici.arkada_yaz({"taslar": taslar})
	taslar[0] = 9
	_yazici.bekle()
	assert_eq(_kayit().oku(), {"taslar": [1, 2] as Array[int], "surum": 1})


func test_son_yazilan_kalir_dogrudan_yazan_arkadakini_bekler() -> void:
	for sira: int in 20:
		_yazici.arkada_yaz({"n": sira, "dolgu": range(5000)})
	assert_true(_yazici.yaz({"n": 99}))
	assert_false(_yazici.yaziyor())
	assert_eq(_kayit().oku(), {"n": 99, "surum": 1})


func test_yeni_yazim_suren_yazimi_bekler() -> void:
	_yazici.arkada_yaz({"n": 1, "dolgu": range(200000)})
	_yazici.arkada_yaz({"n": 2})
	assert_true(FileAccess.file_exists(_yol), "ilki ikincisi başlamadan diskteydi")
	_yazici.bekle()
	assert_eq(_kayit().oku(), {"n": 2, "surum": 1})


func test_yazilamayan_kayit_bildirilir() -> void:
	DirAccess.make_dir_recursive_absolute(_yol + ".gecici")  # dosyanın yerinde klasör var
	_yazici.arkada_yaz({"n": 1})
	assert_false(_yazici.bekle())
	assert_false(_yazici.yaz({"n": 1}))
