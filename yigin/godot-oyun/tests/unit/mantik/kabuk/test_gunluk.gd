extends GutTest
## Gün, takvim günüdür: saat dilimi ve yaz saati değişimi onu kaydırmaz. Beklenen sayılar Python'un
## `datetime`, `zoneinfo` ve `hashlib`iyle hesaplandı.

const YOK: int = Gunluk.YOK


func _gun(yil: int, ay: int, gun: int) -> int:
	return Gunluk.gun_no({"year": yil, "month": ay, "day": gun})


## Cihazın o andaki yerel takvimi: UTC anı ve o andaki saat farkı (dakika).
func _yerelde(utc: int, fark: int) -> int:
	return Gunluk.gun_no(Time.get_datetime_dict_from_unix_time(utc + fark * 60))


func test_gun_numarasi_ve_haftanin_gunu() -> void:
	assert_eq(_gun(1970, 1, 1), 0)
	assert_eq(_gun(2026, 12, 27), 20814)
	assert_eq(_gun(2028, 2, 29), 21243)
	assert_eq(Gunluk.hafta_gunu(0), 3, "perşembe")
	assert_eq(Gunluk.hafta_gunu(20814), 6, "pazar")
	assert_eq(Gunluk.hafta_gunu(21243), 1, "salı")
	var gun: int = Gunluk.tarih(21243)["day"]
	assert_eq(gun, 29)


func test_saat_gunu_degistirmez() -> void:
	for saat: int in [0, 12, 23]:
		var an: Dictionary = {"year": 2026, "month": 12, "day": 27, "hour": saat, "minute": 59}
		assert_eq(Gunluk.gun_no(an), 20814)


## Yer → [yerel gece yarısının UTC anı, önceki fark, sonraki fark, değişimin dakikası, günün
## uzunluğu (dakika), gün].
func test_yaz_saati_degisen_gun_tek_gundur() -> void:
	var yerler: Dictionary[String, PackedInt64Array] = {
		"Berlin, 23 saat": [1806188400, 60, 120, 60, 23 * 60, 20905],
		"Berlin, 25 saat": [1824933600, 120, 60, 180, 25 * 60, 21122],
		"Lord Howe, 24,5 saat": [1806757200, 660, 630, 120, 24 * 60 + 30, 20912],
	}
	for yer: String in yerler:
		var y: PackedInt64Array = yerler[yer]
		assert_eq(_yerelde(y[0] - 60, y[1]), y[5] - 1, yer + ": önceki günün son dakikası")
		for dakika: int in range(0, y[4], 10):
			var fark: int = y[1] if dakika < y[3] else y[2]
			assert_eq(_yerelde(y[0] + dakika * 60, fark), y[5], "%s, dakika %d" % [yer, dakika])
		assert_eq(_yerelde(y[0] + y[4] * 60, y[2]), y[5] + 1, yer + ": ertesi gün")


## Aynı anda dünyanın iki ucunda gün farklıdır; aynı takvim gününde herkes aynı bölümü oynar.
func test_ayni_takvim_gunu_her_saat_diliminde_ayni_tohum() -> void:
	var ogle: int = 20814 * 86400 + 43200  # 27.12.2026 12:00 UTC
	assert_eq(_yerelde(ogle, 14 * 60), 20815, "Kiritimati")
	assert_eq(_yerelde(ogle, -11 * 60), 20814, "Pago Pago")
	assert_eq(_yerelde(ogle, 345), 20814, "Katmandu, 5:45")
	var ertesi: int = _yerelde(ogle + 86400, -11 * 60)
	assert_eq(Gunluk.tohum(ertesi), Gunluk.tohum(_yerelde(ogle, 14 * 60)))


func test_tohum_sabittir_gunler_ayrilir() -> void:
	assert_eq(Gunluk.tohum(20000), 1003895745149467980)
	assert_eq(Gunluk.tohum(20819), 581682971871910369)
	var tohumlar: Dictionary[int, bool] = {}
	for gun: int in range(20814, 20814 + 1000):
		tohumlar[Gunluk.tohum(gun)] = true
	assert_eq(tohumlar.size(), 1000)


func test_ayin_gunleri() -> void:
	var subat: PackedInt32Array = Gunluk.ay(_gun(2028, 2, 29))
	assert_eq(subat.size(), 29)
	assert_eq(subat[0], _gun(2028, 2, 1))
	assert_eq(Gunluk.ay(_gun(2027, 2, 1)).size(), 28)
	assert_eq(Gunluk.ay(_gun(2026, 12, 27))[-1], _gun(2026, 12, 31))


func test_sonuc_ekrandaki_turun_gunune_yazilir_iyi_olan_kalir() -> void:
	var gunluk: Gunluk = Gunluk.new()
	gunluk.bitir(9)
	assert_eq(gunluk.sonuclar, {} as Dictionary[int, int], "sıradan tur takvime girmez")
	gunluk.gec(100, {})
	assert_false(gunluk.oynandi(100))
	for sonuc: int in [-3, 5, 2]:
		gunluk.bitir(sonuc)
	assert_true(gunluk.oynandi(100))
	assert_eq(gunluk.sonuclar, {100: 5} as Dictionary[int, int])
	gunluk.gec(101, {})
	gunluk.bitir(-3)
	assert_eq(gunluk.sonuclar[101], -3, "ilk sonuç olduğu gibi")


func test_iki_yarim_tur_birbirini_silmez() -> void:
	var gunluk: Gunluk = Gunluk.new()
	assert_eq(gunluk.gec(100, {"tur": "sira"}), {})
	assert_eq(gunluk.acik_gun, 100)
	assert_eq(gunluk.bekleyen(YOK), {"tur": "sira"})
	assert_eq(gunluk.gec(YOK, {"tur": "gun"}), {"tur": "sira"})
	assert_eq(gunluk.bekleyen(YOK), {}, "ekrana gelen artık beklemez")
	assert_eq(gunluk.gec(100, {"tur": "sira 2"}), {"tur": "gun"})
	assert_eq(gunluk.gec(YOK, {"tur": "gun 2"}), {"tur": "sira 2"})


## Dünün yarım turu bugüne taşınmaz ve kayıtta birikmez; sıradan tur durur.
func test_yeni_gune_gecince_eski_gunun_yarisi_birakilir() -> void:
	var gunluk: Gunluk = Gunluk.new()
	gunluk.gec(100, {"tur": "sira"})
	gunluk.gec(YOK, {"tur": "dun"})
	assert_eq(gunluk.gec(101, {"tur": "sira"}), {})
	assert_eq(gunluk.bekleyen(100), {})
	assert_eq(gunluk.bekleyen(YOK), {"tur": "sira"})
	gunluk.gec(102, {"tur": "dun"})
	var yarimlar: Dictionary = gunluk.sozluk()["yarim"]
	assert_eq(yarimlar, {YOK: {"tur": "sira"}})


func test_kayittan_ayni_doner_bozuk_deger_atlanir() -> void:
	var gunluk: Gunluk = Gunluk.new()
	assert_eq(YOK, -1, "kayıtta durur, değişirse eski yarım tur kaybolur")
	gunluk.gec(100, {"tur": 1})
	gunluk.bitir(7)
	var geri: Gunluk = Gunluk.new()
	var kayittan: Dictionary = bytes_to_var(var_to_bytes(gunluk.sozluk()))
	geri.yukle(kayittan)
	assert_eq(geri.sozluk(), gunluk.sozluk())
	assert_eq(geri.acik_gun, 100)
	var bozuk: Gunluk = Gunluk.new()
	bozuk.yukle({"acik_gun": "x", "sonuclar": {"a": 1, 5: "b", 6: 2}, "yarim": [1]})
	assert_eq(bozuk.sozluk(), {"acik_gun": YOK, "sonuclar": {6: 2}, "yarim": {}})
	bozuk.yukle({})
	assert_eq(bozuk.sonuclar, {6: 2} as Dictionary[int, int])
