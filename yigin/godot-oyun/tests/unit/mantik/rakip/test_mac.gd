extends GutTest
## Maç: kayıt, geri alma ve kimin oynadığı. Oyun, sırayla 1-3 sayılan küçük bir sayı oyunudur;
## 10'u söyleyen kazanır.


class SayiMaci:
	extends Mac
	var toplam: int
	var sira: int

	func _ac() -> void:
		toplam = 0
		sira = baslayan

	func _hamle(hamle: int) -> bool:
		if _bitti() or hamle < 1 or hamle > 3:
			return false
		toplam += hamle
		sira = 1 - sira
		return true

	func _sira() -> int:
		return sira

	func _bitti() -> bool:
		return toplam >= 10


func _mac(ilk: int, kip: Mac.Kip, hamleler: PackedInt32Array = []) -> SayiMaci:
	var mac: SayiMaci = SayiMaci.new(ilk, kip)
	for hamle: int in hamleler:
		assert_true(mac.oyna(hamle))
	return mac


func test_baslayan_tohumun_tekligidir() -> void:
	assert_eq(_mac(6, Mac.Kip.ZOR).sira, 0)
	assert_eq(_mac(7, Mac.Kip.ZOR).sira, 1)
	assert_eq(_mac(7, Mac.Kip.ZOR).baslayan, 1)
	assert_eq(_mac(0, Mac.Kip.ZOR).kip, Mac.Kip.ZOR)


func test_gecersiz_hamle_gecmise_girmez() -> void:
	var mac: SayiMaci = _mac(0, Mac.Kip.IKI_KISI, [2])
	assert_false(mac.oyna(4))
	assert_eq(mac.gecmis, PackedInt32Array([2]))


func test_kayittan_ayni_yerden_surer() -> void:
	var mac: SayiMaci = _mac(1, Mac.Kip.ORTA, [2, 3, 1])
	var kayit: Dictionary = bytes_to_var(var_to_bytes(mac.durum()))
	assert_eq(kayit, {"kip": 2, "baslayan": 1, "gecmis": PackedInt32Array([2, 3, 1])})
	mac.oyna(1)
	var yazilan: PackedInt32Array = kayit["gecmis"]
	assert_eq(yazilan.size(), 3, "kayıt sonraki hamleyle değişmez")
	var geri: SayiMaci = _mac(0, Mac.Kip.IKI_KISI, [1])
	assert_true(geri.yukle(kayit))
	assert_eq([geri.toplam, geri.sira, geri.baslayan, geri.kip], [6, 0, 1, Mac.Kip.ORTA])
	assert_eq(geri.gecmis, PackedInt32Array([2, 3, 1]))


func test_bozuk_kayit_yuklenmez() -> void:
	var iyi: Dictionary = {"kip": 3, "baslayan": 0, "gecmis": PackedInt32Array([2, 3])}
	assert_true(_mac(0, Mac.Kip.IKI_KISI).yukle(iyi))
	for bozma: Dictionary in [
		{"kip": 4},
		{"kip": -1},
		{"kip": "1"},
		{"baslayan": 2},
		{"baslayan": -1},
		{"baslayan": null},
		{"gecmis": [2, 3]},
		{"gecmis": PackedInt32Array([2, 4])},
	]:
		assert_false(_mac(0, Mac.Kip.IKI_KISI).yukle(iyi.merged(bozma, true)), str(bozma))
	assert_false(_mac(0, Mac.Kip.IKI_KISI).yukle({}))


func test_iki_kiside_bir_hamle_geri_alinir() -> void:
	var mac: SayiMaci = _mac(0, Mac.Kip.IKI_KISI)
	assert_false(mac.geri_al())
	mac = _mac(0, Mac.Kip.IKI_KISI, [1, 2, 3])
	assert_true(mac.geri_al())
	assert_eq(mac.gecmis, PackedInt32Array([1, 2]))
	assert_eq([mac.toplam, mac.sira], [3, 0])


func test_bilgisayara_karsi_insanin_sirasina_doner() -> void:
	var mac: SayiMaci = _mac(0, Mac.Kip.KOLAY, [1, 2, 3, 1])
	assert_true(mac.geri_al())
	assert_eq(mac.gecmis, PackedInt32Array([1, 2]))
	mac = _mac(1, Mac.Kip.KOLAY, [3])
	assert_true(mac.geri_al())
	assert_eq(mac.gecmis.size(), 0, "bilgisayar başlamıştı, yeniden oynar")


func test_bilgisayar_yalniz_kendi_sirasinda_ve_mac_surerken_oynar() -> void:
	assert_false(_mac(1, Mac.Kip.IKI_KISI).bilgisayar_mi())
	assert_true(_mac(1, Mac.Kip.KOLAY).bilgisayar_mi())
	assert_false(_mac(0, Mac.Kip.ZOR).bilgisayar_mi())
	assert_false(_mac(1, Mac.Kip.ZOR, [3, 3, 3, 1]).bilgisayar_mi(), "maç bitti")
