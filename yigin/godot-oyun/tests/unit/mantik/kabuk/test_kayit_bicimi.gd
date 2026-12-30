extends GutTest
## Kayıt dosyasının içi: her bozulma anlaşılır, eski sürüm adım adım yükselir.

const VERI: Dictionary = {"surum": 1, "tur": {"rng": 9007199254740993, "taslar": [1, 2]}}


func test_paket_acilinca_ayni_veri_buyuk_tamsayi_dahil() -> void:
	var geri: Dictionary = KayitBicimi.coz(KayitBicimi.paketle(VERI))
	assert_eq(geri, VERI)
	var rng: int = geri["tur"]["rng"]
	assert_eq(rng, 9007199254740993, "2^53 + 1 ondalıkta yuvarlanırdı")


func test_paket_imza_ve_ozetle_baslar() -> void:
	var paket: PackedByteArray = KayitBicimi.paketle({"a": 1})
	assert_eq(paket.slice(0, 4).get_string_from_ascii(), "KBK1")
	var govde: PackedByteArray = var_to_bytes({"a": 1})
	assert_eq(paket.size(), 36 + govde.size())
	assert_eq(paket.slice(36), govde)


func test_her_kesik_dosya_reddedilir() -> void:
	var paket: PackedByteArray = KayitBicimi.paketle(VERI)
	for boy: int in paket.size():
		assert_eq(KayitBicimi.coz(paket.slice(0, boy)), {}, "ilk %d bayt" % boy)


func test_her_bozuk_bayt_reddedilir() -> void:
	var paket: PackedByteArray = KayitBicimi.paketle(VERI)
	for yer: int in paket.size():
		var bozuk: PackedByteArray = paket.duplicate()
		bozuk[yer] ^= 1
		assert_eq(KayitBicimi.coz(bozuk), {}, "bayt %d" % yer)


func test_ozeti_dogru_ama_sozluk_olmayan_reddedilir() -> void:
	var govde: PackedByteArray = var_to_bytes([1, 2])
	var ozet: HashingContext = HashingContext.new()
	ozet.start(HashingContext.HASH_SHA256)
	ozet.update(govde)
	assert_eq(KayitBicimi.coz("KBK1".to_ascii_buffer() + ozet.finish() + govde), {})


func test_eski_surum_adim_adim_yukselir() -> void:
	var adimlar: Array[int] = []
	var adim: Callable = func(eski: int, veri: Dictionary) -> Dictionary:
		adimlar.append(eski)
		veri["ic"]["a"] += 1
		return {"ic": veri["ic"], "yol": "%s%d" % [veri.get("yol", ""), eski]}
	var eski: Dictionary = {"surum": 1, "ic": {"a": 1}}
	var yeni: Dictionary = KayitBicimi.yukselt(eski, 3, adim)
	assert_eq(yeni, {"surum": 3, "ic": {"a": 3}, "yol": "12"})
	assert_eq(adimlar, [1, 2] as Array[int])
	assert_eq(eski, {"surum": 1, "ic": {"a": 1}}, "eldeki veri değişmez")
	assert_eq(KayitBicimi.yukselt({"surum": 3, "x": 1}, 3, adim), {"surum": 3, "x": 1})
	assert_eq(adimlar, [1, 2] as Array[int], "güncel kayıtta adım yok")


func test_yukselemeyen_kayit_bostur() -> void:
	var ayni: Callable = func(_eski: int, veri: Dictionary) -> Dictionary: return veri
	var bos: Callable = func(_eski: int, _veri: Dictionary) -> Dictionary: return {}
	var hatali: Callable = func(_eski: int, _veri: Dictionary) -> Variant: return null
	assert_eq(KayitBicimi.yukselt({"surum": 1, "x": 1}, 2, bos), {}, "adım başarısız")
	assert_eq(KayitBicimi.yukselt({"surum": 1, "x": 1}, 2, hatali), {}, "adım yarıda kaldı")
	assert_eq(KayitBicimi.yukselt({"surum": 3, "x": 1}, 2, ayni), {}, "yeni oyunun kaydı")
	assert_eq(KayitBicimi.yukselt({"surum": 0, "x": 1}, 2, ayni), {})
	assert_eq(KayitBicimi.yukselt({"surum": "1", "x": 1}, 2, ayni), {})
	assert_eq(KayitBicimi.yukselt({"x": 1}, 2, ayni), {})
