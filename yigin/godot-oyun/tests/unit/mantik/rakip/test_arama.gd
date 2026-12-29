extends GutTest
## Arama, üç taş oyununda (3x3) budamasız aramayla karşılaştırılır.

const DIZILER: Array[int] = [7, 56, 448, 73, 146, 292, 273, 84]
const KONUMLAR: Array[PackedInt32Array] = [[], [4], [0, 4, 8], [1, 2, 3], [4, 0, 8, 2]]


class UcTas:
	var taslar: PackedInt32Array = [0, 0]
	var sira: int = 0

	static func kur(hamleler: PackedInt32Array) -> UcTas:
		var tur: UcTas = UcTas.new()
		for hamle: int in hamleler:
			tur = tur.oynanmis(hamle)
		return tur

	func oynanmis(hamle: int) -> UcTas:
		var yeni: UcTas = UcTas.new()
		yeni.taslar = taslar.duplicate()
		yeni.taslar[sira] |= 1 << hamle
		yeni.sira = 1 - sira
		return yeni

	func boslar() -> PackedInt32Array:
		var sonuc: PackedInt32Array = []
		for hucre: int in 9:
			if ((taslar[0] | taslar[1]) >> hucre) & 1 == 0:
				sonuc.append(hucre)
		return sonuc

	func dizi(oyuncu: int) -> bool:
		return DIZILER.any(func(d: int) -> bool: return taslar[oyuncu] & d == d)


class UcTasRakip:
	extends Arama

	func _hamleler(tur: RefCounted) -> PackedInt32Array:
		return (tur as UcTas).boslar()

	func _sonrasi(tur: RefCounted, hamle: int) -> RefCounted:
		return (tur as UcTas).oynanmis(hamle)

	func _sira(tur: RefCounted) -> int:
		return (tur as UcTas).sira

	func _kazanan(tur: RefCounted) -> int:
		var bu: UcTas = tur
		if bu.dizi(0):
			return 0
		if bu.dizi(1):
			return 1
		return BERABERE if bu.boslar().is_empty() else SURUYOR

	## Tek taşın hâlâ açık dizileri.
	func _deger(tur: RefCounted, oyuncu: int) -> int:
		var bu: UcTas = tur
		var fark: int = 0
		for d: int in DIZILER:
			fark += int(bu.taslar[1 - oyuncu] & d == 0) - int(bu.taslar[oyuncu] & d == 0)
		return fark


## Budamasız, sıralamasız arama.
func _duz(rakip: UcTasRakip, tur: UcTas, kalan: int) -> int:
	if kalan == 0 or rakip._kazanan(tur) != Arama.SURUYOR:
		return rakip._sonuc(tur, kalan)
	var sonuclar: Array[int] = []
	for hamle: int in tur.boslar():
		sonuclar.append(_duz(rakip, tur.oynanmis(hamle), kalan - 1))
	return sonuclar.max() if tur.sira == rakip._ben else sonuclar.min()


func test_her_derinlikte_budamasiz_aramayla_ayni_degeri_bulur() -> void:
	for hamleler: PackedInt32Array in KONUMLAR:
		var tur: UcTas = UcTas.kur(hamleler)
		for derinlik: int in range(1, 5):
			for tohum: int in 3:
				var rakip: UcTasRakip = UcTasRakip.new(1000000)
				var sonra: UcTas = tur.oynanmis(rakip.sec(tur, derinlik, tohum))
				var bulunan: int = _duz(rakip, sonra, rakip.derinlik - 1)
				var beklenen: int = _duz(rakip, tur, rakip.derinlik)
				assert_eq(bulunan, beklenen, "%s, derinlik %d" % [hamleler, derinlik])


func test_kusursuz_oyun_berabere_biter() -> void:
	var tur: UcTas = UcTas.new()
	var rakip: UcTasRakip = UcTasRakip.new(1000000)
	while rakip._kazanan(tur) == Arama.SURUYOR:
		tur = tur.oynanmis(rakip.sec(tur, 9, 3))
	assert_eq(rakip._kazanan(tur), Arama.BERABERE)


func test_kesin_kazanci_hemen_oynar_kaybi_onler() -> void:
	for tohum: int in 5:
		var rakip: UcTasRakip = UcTasRakip.new(1000000)
		assert_eq(rakip.sec(UcTas.kur([0, 3, 1, 4]), 6, tohum), 2)
		assert_eq(rakip.derinlik, 1, "kazanç bulununca daha derine bakmaz")
		assert_eq(rakip.sec(UcTas.kur([0, 4, 1]), 2, tohum), 2)
		assert_eq(rakip.derinlik, 2)


func test_yakin_kazanc_uzak_kayip_yeglenir_beraberlik_arada() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1)
	var biten: UcTas = UcTas.kur([0, 3, 1, 4, 2])
	rakip._ben = 0
	assert_eq(rakip._sonuc(biten, 2), Arama.KAZANC + 2)
	rakip._ben = 1
	assert_eq(rakip._sonuc(biten, 2), -Arama.KAZANC - 2)
	assert_eq(rakip._sonuc(UcTas.kur([0, 1, 2, 4, 3, 5, 7, 6, 8]), 2), 0)
	assert_eq(rakip._sonuc(UcTas.kur([4]), 2), -4, "ortadaki taş rakibin dört dizisini kapatır")


func test_parca_parca_arama_ayni_hamleyi_ayni_sayida_tahtayla_bulur() -> void:
	for tohum: int in 4:
		var butun: UcTasRakip = UcTasRakip.new(700)
		var parcali: UcTasRakip = UcTasRakip.new(700)
		var hamle: int = butun.sec(UcTas.new(), 9, tohum)
		parcali.baslat(UcTas.new(), 9, tohum)
		var adim: int = 0
		while not parcali.adim(10):
			adim += 1
			assert_between(parcali.bakilan, adim * 10, adim * 10 + 8 * adim)
		assert_gt(adim, 30)
		assert_eq([parcali.secilen, parcali.bakilan], [hamle, butun.bakilan])


func test_butce_bitince_durur_ama_hamle_verir() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1)
	assert_has(range(9), rakip.sec(UcTas.new(), 9, 1))
	assert_eq([rakip.bakilan, rakip.derinlik], [1, 0])
	rakip = UcTasRakip.new(300)
	rakip.sec(UcTas.new(), 9, 1)
	assert_between(rakip.bakilan, 300, 308)
	assert_eq(rakip.derinlik, 3, "dördüncü derinlik yarım kalır")


## Yarım derinliğin ilk baktığı önceki derinliğin en iyisidir; hiç bakamadıysa önceki seçim kalır.
func test_yarim_derinlik_oncekinden_kotusunu_secmez() -> void:
	var tur: UcTas = UcTas.kur([0, 4, 1])
	for butce: int in range(1, 60):
		var rakip: UcTasRakip = UcTasRakip.new(butce)
		var hamle: int = rakip.sec(tur, 6, 2)
		if rakip.derinlik >= 2:
			assert_eq(hamle, 2, "bütçe %d" % butce)


func test_yarim_derinlikte_bulunan_daha_iyi_hamle_secilir() -> void:
	var tur: UcTas = UcTas.kur([0, 1])
	var butun: UcTasRakip = UcTasRakip.new(1000000)
	assert_eq(butun.sec(tur, 2, 0), 4)
	assert_eq(butun.sec(tur, 3, 0), 6, "üçüncü kat fikrini değiştirir")
	var yarim: UcTasRakip = UcTasRakip.new(butun.bakilan - 1)
	assert_eq(yarim.sec(tur, 3, 0), 6)
	assert_eq(yarim.derinlik, 2)


func test_durdurulan_arama_hemen_biter() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1000000)
	rakip.baslat(UcTas.new(), 9, 1)
	assert_false(rakip.adim(50))
	rakip.dur()
	assert_true(rakip.adim(50))
	assert_between(rakip.bakilan, 50, 58)
	assert_between(rakip.secilen, 0, 8)


func test_baslamadan_durdurulan_arama_hic_bakmaz_ilk_hamleyi_verir() -> void:
	for tohum: int in 5:
		var rakip: UcTasRakip = UcTasRakip.new(1000000)
		rakip.baslat(UcTas.new(), 9, tohum)
		assert_false(rakip.adim(0))
		assert_eq(rakip.bakilan, 0)
		rakip.dur()
		assert_true(rakip.adim(50))
		assert_eq(rakip.bakilan, 0)
		assert_eq(rakip.secilen, Arama._karistir(UcTas.new().boslar(), tohum)[0])


func test_hamlesiz_konumda_arama_hemen_biter_hamle_vermez() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1000000)
	assert_eq(rakip.sec(UcTas.kur([0, 1, 2, 4, 3, 5, 7, 6, 8]), 3, 1), -1)
	assert_true(rakip.bitti)
	assert_eq(rakip.bakilan, 0)


func test_yeniden_baslayan_arama_yenisiyle_ayni_bakar() -> void:
	var eski: UcTasRakip = UcTasRakip.new(1000000)
	for hamleler: PackedInt32Array in KONUMLAR:
		for tohum: int in 6:
			var yeni: UcTasRakip = UcTasRakip.new(1000000)
			yeni.sec(UcTas.kur(hamleler), 3, tohum)
			eski.sec(UcTas.kur(hamleler), 3, tohum)
			assert_eq(eski.bakilan, yeni.bakilan, "%s, tohum %d" % [hamleler, tohum])


func test_tek_hamle_varsa_aramaz_yeniden_baslayinca_sayac_sifirlanir() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1000000)
	rakip.sec(UcTas.new(), 2, 1)
	assert_eq(rakip.sec(UcTas.kur([0, 1, 2, 4, 3, 5, 7, 6]), 9, 1), 8)
	assert_eq([rakip.bakilan, rakip.derinlik], [0, 0])
	rakip.sec(UcTas.kur([0, 1, 2, 4, 3, 5, 7]), 1, 1)
	assert_eq(rakip.bakilan, 2, "iki hamle varsa ikisine de bakar")


## İyi hamle önce bakılırsa budama erken başlar. Sayılar ölçümdür: sıralama, kesen hamle ya da
## karıştırma bilerek değişince yenilenir; büyüyorsa arama yavaşlamıştır.
func test_bakilan_tahta_sayisi_degismez() -> void:
	var toplam: PackedInt32Array = [0, 0, 0]
	for tohum: int in 6:
		for sira: int in 3:
			var rakip: UcTasRakip = UcTasRakip.new(1000000)
			rakip.sec(UcTas.new(), sira + 2, tohum)
			toplam[sira] += rakip.bakilan
	assert_eq(toplam, PackedInt32Array([204, 822, 2502]))


func test_degere_gore_siralama_hamle_yitirmez() -> void:
	var rakip: UcTasRakip = UcTasRakip.new(1)
	var tur: UcTas = UcTas.kur([0])
	rakip._ben = 1
	assert_eq(rakip._degere_gore(tur, tur.boslar(), true)[0], 4, "benim en iyim orta")
	rakip._ben = 0
	assert_eq(rakip._degere_gore(tur, tur.boslar(), false)[0], 4, "rakibin en iyisi orta")
	var sirali: PackedInt32Array = rakip._degere_gore(tur, tur.boslar(), true)
	assert_eq(sirali[-1], 4)
	sirali.sort()
	assert_eq(sirali, PackedInt32Array([1, 2, 3, 4, 5, 6, 7, 8]))


func test_karistirma_her_sirayi_verir_ayni_tohum_ayni_sirayi() -> void:
	var gorulen: Dictionary[PackedInt32Array, bool] = {}
	for tohum: int in 60:
		var sirali: PackedInt32Array = Arama._karistir([1, 2, 3], tohum)
		assert_eq(Arama._karistir([1, 2, 3], tohum), sirali)
		gorulen[sirali] = true
	assert_eq(gorulen.size(), 6)
