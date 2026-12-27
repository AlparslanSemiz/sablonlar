extends GutTest
## Kayıt dosyası hangi adımda kesilirse kesilsin sağlam bir kayıt okunur. Yol denemeye özeldir ve
## süreç numarası taşır: `boz` aynı testi yan yana koşar.

const EKLER: Array[String] = ["", ".gecici", ".yedek", ".bozuk"]

var _dizin: String = "user://deneme/kayit-%d" % OS.get_process_id()
var _yol: String = _dizin + "/alt/k.kbk"


func before_each() -> void:
	_temizle()


func after_all() -> void:
	_temizle()
	DirAccess.remove_absolute(_yol.get_base_dir())
	DirAccess.remove_absolute(_dizin)


func _temizle() -> void:
	for ek: String in EKLER:
		if FileAccess.file_exists(_yol + ek):
			DirAccess.remove_absolute(_yol + ek)


func _kayit(surum: int = 1) -> Kayit:
	return Kayit.new(_yol, surum, _goc)


func _goc(eski: int, veri: Dictionary) -> Dictionary:
	veri["goc"] = eski
	return veri


func _koy(ek: String, paket: PackedByteArray) -> void:
	var dosya: FileAccess = FileAccess.open(_yol + ek, FileAccess.WRITE)
	dosya.store_buffer(paket)
	dosya.close()


func _sayi(ek: String = "") -> int:
	return KayitBicimi.coz(FileAccess.get_file_as_bytes(_yol + ek)).get("n", -1)


## Kaydın kendi seçtiği dosyadan okunan sayı.
func _okunan() -> int:
	return _kayit().oku().get("n", -1)


func test_dosya_yoksa_bos_yazinca_ayni_veri() -> void:
	assert_eq(_kayit().oku(), {})
	assert_true(_kayit().yaz({"n": 1}), "klasörü de kurar")
	assert_eq(_kayit().oku(), {"n": 1, "surum": 1})
	assert_true(_kayit().yaz({"n": 2, "surum": 9}))
	assert_eq(_kayit().oku(), {"n": 2, "surum": 1}, "sürümü kayıt koyar, veri değil")
	assert_false(FileAccess.file_exists(_yol + ".gecici"))


func test_onceki_kayit_yedekte_kalir_ayni_veri_yedegi_ezmez() -> void:
	for sayi: int in [1, 2, 2]:
		assert_true(_kayit().yaz({"n": sayi}))
	assert_eq(_sayi(), 2)
	assert_eq(_sayi(".yedek"), 1)
	assert_true(_kayit().yaz({"n": 3}))
	assert_eq(_sayi(".yedek"), 2)


func test_bozuk_dosyada_yedege_donulur_bozuk_saklanir_yedek_ezilmez() -> void:
	_kayit().yaz({"n": 1})
	_kayit().yaz({"n": 2})
	_koy("", "çöp".to_utf8_buffer())
	assert_eq(_okunan(), 1)
	assert_true(_kayit().yaz({"n": 3}))
	assert_eq(_sayi(), 3)
	assert_eq(_sayi(".yedek"), 1, "sağlam yedeğin yerine bozuk dosya geçmez")
	assert_eq(FileAccess.get_file_as_string(_yol + ".bozuk"), "çöp")


func test_hepsi_bozuksa_temiz_baslar() -> void:
	_kayit().yaz({"n": 1})
	for ek: String in ["", ".gecici", ".yedek"]:
		_koy(ek, PackedByteArray([1, 2, 3]))
	assert_eq(_kayit().oku(), {})
	assert_true(_kayit().yaz({"n": 2}))
	assert_eq(_okunan(), 2)


## Yazma her baytta kesilebilir; asıl dosya yerindeyken yarım geçici dosya hiçbir şeyi değiştirmez.
func test_yarim_yazma_eskiyi_bozmaz() -> void:
	_kayit().yaz({"n": 1})
	var yeni: PackedByteArray = KayitBicimi.paketle({"n": 2, "surum": 1})
	for boy: int in yeni.size():
		_koy(".gecici", yeni.slice(0, boy))
		assert_eq(_okunan(), 1, "%d bayt yazılmıştı" % boy)


## Eskisi yedeğe geçti, yenisi henüz yerine geçmedi: yeni kayıt geçici dosyadadır.
func test_degistirme_arasinda_kesilirse_yeni_kayit_okunur_ve_sonraki_yazmada_ezilmez() -> void:
	_kayit().yaz({"n": 1})
	DirAccess.rename_absolute(_yol, _yol + ".yedek")
	_koy(".gecici", KayitBicimi.paketle({"n": 2, "surum": 1}))
	assert_eq(_okunan(), 2)
	assert_true(_kayit().yaz({"n": 3}))
	assert_eq(_sayi(), 3)
	assert_eq(_sayi(".yedek"), 2)


## Geçici dosya tamdı ama değiştirme başlamamıştı: asıl dosya geçerlidir, yedeğe de o geçer.
func test_asil_dosya_dururken_tam_gecici_onun_yerine_gecmez() -> void:
	_kayit().yaz({"n": 1})
	_koy(".gecici", KayitBicimi.paketle({"n": 2, "surum": 1}))
	assert_eq(_okunan(), 1)
	assert_true(_kayit().yaz({"n": 3}))
	assert_eq(_sayi(".yedek"), 1)


func test_degistirme_arasinda_yarim_gecici_varsa_yedek_okunur() -> void:
	_kayit().yaz({"n": 1})
	DirAccess.rename_absolute(_yol, _yol + ".yedek")
	_koy(".gecici", KayitBicimi.paketle({"n": 2, "surum": 1}).slice(0, 40))
	assert_eq(_okunan(), 1)
	assert_true(_kayit().yaz({"n": 3}))
	assert_eq(_sayi(), 3)
	assert_eq(_sayi(".yedek"), 1)


func test_eski_surum_gocle_okunur_yeni_surum_ayrilir() -> void:
	_kayit(1).yaz({"n": 1})
	assert_eq(_kayit(3).oku(), {"n": 1, "surum": 3, "goc": 2})
	_kayit(3).yaz({"n": 5})
	assert_eq(_sayi(".yedek"), 1, "göç bozuksa eski kayıt yedektedir")
	DirAccess.remove_absolute(_yol + ".yedek")
	assert_eq(_kayit(2).oku(), {}, "yeni oyunun kaydını eski oyun okumaz")
	assert_true(_kayit(2).yaz({"n": 6}))
	assert_eq(_sayi(".bozuk"), 5, "ama silmez de")


func test_yazilamayan_yerde_false_doner() -> void:
	_kayit().yaz({"n": 1})
	var engel: String = _yol + ".gecici"
	DirAccess.make_dir_absolute(engel)
	assert_false(_kayit().yaz({"n": 2}))
	assert_eq(_sayi(), 1)
	DirAccess.remove_absolute(engel)
	assert_true(_kayit().yaz({"n": 2}))


func test_eski_dosya_yer_degistiremezse_false_doner_eskisi_kalir() -> void:
	_kayit().yaz({"n": 1})
	DirAccess.make_dir_recursive_absolute(_yol + ".yedek/dolu")
	assert_false(_kayit().yaz({"n": 2}))
	assert_eq(_sayi(), 1)
	DirAccess.remove_absolute(_yol + ".yedek/dolu")
	DirAccess.remove_absolute(_yol + ".yedek")
