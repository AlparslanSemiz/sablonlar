extends GutTest
## Hata listesi küçük kalır, yineleneni sayar, kişiyi ele verecek parçaları siler.


func test_ayni_hata_tek_satirda_sayilir_en_yeni_sonda() -> void:
	var kayit: HataKaydi = HataKaydi.new()
	assert_eq(kayit.metin(), "")
	for ne: String in ["bir", "iki", "bir"]:
		kayit.ekle(ne)
	assert_eq(kayit.metin(), "1x iki\n2x bir")


## Her karede çıkan hata diski her karede yazdırmaz.
func test_yinelenen_hata_seyrek_yazdirir() -> void:
	var kayit: HataKaydi = HataKaydi.new()
	var yazilan: Array[int] = []
	for sira: int in range(1, 101):
		if kayit.ekle("ayni"):
			yazilan.append(sira)
	assert_eq(yazilan, [1, 2, 4, 8, 16, 32, 64] as Array[int])


func test_liste_yirmi_satiri_satir_dort_yuz_harfi_asmaz() -> void:
	var kayit: HataKaydi = HataKaydi.new()
	for sira: int in 20:
		kayit.ekle("hata %d" % sira)
	assert_eq(kayit.metin().count("\n"), 19)
	assert_string_starts_with(kayit.metin(), "1x hata 0\n")
	kayit.ekle("a ".repeat(500))
	assert_eq(kayit.metin().count("\n"), 19)
	assert_string_starts_with(kayit.metin(), "1x hata 1\n")
	assert_eq(kayit.metin().get_slice("\n", 19).length(), 403, "400 harf ve `1x `")


func test_kisiyi_ele_verecek_parcalar_silinir() -> void:
	var ornekler: Dictionary[String, String] = {
		"acilmadi C:\\Users\\Ad Soyad\\oyun\\a.png": "acilmadi ‹klasör›/a.png",
		"C:/Users/ad/a.png yok": "‹klasör›/a.png yok",
		"'/data/user/0/com.example.oyun/files/k.kbk'": "'‹klasör›/k.kbk'",
		"/home/ad/k.kbk yok": "‹klasör›/k.kbk yok",
		"/home/ad/k.kbk ve /tmp/b/x": "‹klasör›/x",  # boşluklu yol olabilir: fazlası silinir
		"file:///C:/Users/ad/a.png yok": "‹adres› yok",
		"https://example.com/?ad=x geldi": "‹adres› geldi",
		"ad.soyad@example.com yazdi": "‹e-posta› yazdi",
		"192.168.1.20 yanit vermedi": "‹ip› yanit vermedi",
		"kimlik 3f2a9c1e7b6d4f508a1b2c3d4e5f6071": "kimlik ‹kimlik›",
		"iki\nsatir\tvar": "iki satir var",
	}
	for ham: String in ornekler:
		assert_eq(HataKaydi.temizle(ham), ornekler[ham])


## Hatanın nerede olduğu okunur kalmalı.
func test_oyunun_kendi_yollari_kalir() -> void:
	for satir: String in [
		"1.0.0 BETIK bos nesne @ res://src/ana/ana.gd:42 _on_hucre_secildi",
		"HATA @ core/io/file_access.cpp:120 open",
		"user://kayit.kbk okunamadi, 0/3 ve/veya",
		"res://src/parcalar/satin_alma/satin_alma.gd:7 urunleri_guncelle_ve_yaz",
	]:
		assert_eq(HataKaydi.temizle(satir), satir)


func test_yazilan_geri_okunur_bozuk_satir_atlanir() -> void:
	var kayit: HataKaydi = HataKaydi.new()
	for ne: String in ["2x gibi", "b", "b"]:
		kayit.ekle(ne)
	assert_eq(HataKaydi.coz(kayit.metin()).metin(), "1x 2x gibi\n2x b")
	assert_eq(HataKaydi.coz("bozuk\n-3x a\n0x b\n3xc\n\n3x c").metin(), "3x c")


## Açılışta bir kez çıkan hata da her açılışta yazılır; yoksa sayı 2'de takılırdı.
func test_sayi_acilislar_arasinda_artar() -> void:
	var suren: HataKaydi = HataKaydi.coz("2x c")
	assert_true(suren.ekle("c"))
	assert_eq(suren.metin(), "3x c")
	assert_true(suren.ekle("c"))
	assert_false(suren.ekle("c"))
	assert_eq(suren.metin(), "5x c")


func test_dusen_hata_donunce_yeniden_yazilir() -> void:
	var kayit: HataKaydi = HataKaydi.new()
	for kez: int in 2:
		kayit.ekle("c")
	for sira: int in HataKaydi.EN_COK:
		kayit.ekle("hata %d" % sira)
	assert_true(kayit.ekle("c"))
	assert_string_ends_with(kayit.metin(), "\n1x c")
