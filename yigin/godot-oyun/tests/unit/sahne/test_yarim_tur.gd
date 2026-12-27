extends KabukTesti
## Çöken uygulama: kabuk hiçbir sistem bildirimi almadan yok olur, kayıt hamleden kalandır.

const ANA: PackedScene = preload("res://src/ana/ana.tscn")


## Son kayıttan sonraki bekleme dolmuş sayılır.
func _hamle_oyna() -> void:
	var ana: Ana = kabuk.oyun
	var tahta: Node = ana.get_node("Tahta")
	tahta.emit_signal("hucre_secildi", ana.tur.oynanir_hucreler()[0])
	await wait_seconds(KayitSirasi.ARA + 0.05)


func test_hamleden_sonra_coken_oyun_ayni_turla_surer() -> void:
	ac(ANA)
	var ana: Ana = kabuk.oyun
	await _hamle_oyna()
	await _hamle_oyna()
	assert_eq(ana.tur.hamle, 18)
	var iz: String = ana.tur.iz()
	var ozet: String = satirlar[-1].get_slice("ozet=", 1)
	assert_string_starts_with(satirlar[-1], "KABUK hamle kayit=tamam sure=")
	kapat()
	satirlar.clear()
	ac(ANA)
	ana = kabuk.oyun
	assert_eq(ana.tur.iz(), iz)
	assert_string_starts_with(satirlar[0], "KABUK acilis tur=surdu ozet=%s ekran=MENU" % ozet)


func test_oyunun_kendi_yeni_tur_dugmesi_de_kaydedilir() -> void:
	ac(ANA)
	await _hamle_oyna()
	var ana: Ana = kabuk.oyun
	var yeni: Button = ana.get_node("Dugme")
	yeni.pressed.emit()
	var iz: String = ana.tur.iz()
	await wait_seconds(KayitSirasi.ARA + 0.05)
	kapat()
	ac(ANA)
	ana = kabuk.oyun
	assert_eq(ana.tur.iz(), iz)


func test_art_arda_bildirimler_tek_kayittir() -> void:
	ac()
	await wait_seconds(KayitSirasi.ARA + 0.05)
	satirlar.clear()
	for sira: int in 20:
		kabuk.oyun.hamle_bitti.emit()
	await wait_process_frames(3)
	assert_eq(satirlar.size(), 1, "aynı karedekiler hemen, tek kayıt")
	kabuk.oyun.hamle_bitti.emit()
	await wait_process_frames(2)
	assert_eq(satirlar.size(), 1, "ara dolmadı")
	await wait_seconds(KayitSirasi.ARA + 0.05)
	assert_eq(satirlar.size(), 2)
