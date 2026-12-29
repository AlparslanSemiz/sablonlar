extends GutTest
## Rakip düşünürken kareler akar; iş parçacıklı ve dilimli yol aynı hamleyi verir.

const OYUN: GDScript = preload("res://tests/unit/mantik/rakip/test_arama.gd")

var _isci: RakipIsci


func before_each() -> void:
	_isci = add_child_autofree(RakipIsci.new())
	watch_signals(_isci)


func _arama(butce: int = 1000000) -> Arama:
	var arama: Arama = OYUN.UcTasRakip.new(butce)
	arama.baslat(OYUN.UcTas.new(), 7, 5)
	return arama


func test_iki_yol_ayni_hamleyi_verir_ekran_donmaz() -> void:
	var beklenen: int = OYUN.UcTasRakip.new(1000000).sec(OYUN.UcTas.new(), 7, 5)
	for parcacikli: bool in [true, false]:
		_isci.parcacikli = parcacikli
		var arama: Arama = _arama()
		_isci.dusun(arama)
		await wait_process_frames(2)
		assert_false(arama.bitti, "iki kare geçti, hesap sürüyor (parçacıklı: %s)" % parcacikli)
		assert_true(_isci.dusunuyor())
		await wait_for_signal(_isci.karar, 20.0)
		assert_signal_emitted_with_parameters(_isci, "karar", [beklenen])
		assert_false(_isci.dusunuyor())
	assert_signal_emit_count(_isci, "karar", 2)


## En kısası ölçülür: makinenin o anki yükü değil dilimin kendi sınırı sınanır.
func test_dilim_bir_kareyi_asmaz() -> void:
	_isci.parcacikli = false
	_isci.dusun(_arama())
	var en_kisa: int = 1000
	for kare: int in 5:
		var basla: int = Time.get_ticks_msec()
		_isci._process(0.0)
		en_kisa = mini(en_kisa, Time.get_ticks_msec() - basla)
	assert_between(en_kisa, RakipIsci.DILIM_MS, 4 * RakipIsci.DILIM_MS)


func test_hizli_karar_yarim_saniye_bekler() -> void:
	for parcacikli: bool in [true, false]:
		_isci.parcacikli = parcacikli
		_isci.dusun(_arama(1))
		await wait_seconds(0.3)
		assert_true(_isci.dusunuyor())
		await wait_for_signal(_isci.karar, 2.0)
		assert_false(_isci.dusunuyor())


func test_vazgecilen_ve_yerine_baskasi_gelen_hesap_yayilmaz() -> void:
	for parcacikli: bool in [true, false]:
		_isci.parcacikli = parcacikli
		_isci.dusun(_arama())
		_isci.dusun(_arama())
		_isci.vazgec()
		assert_false(_isci.dusunuyor())
		await wait_seconds(0.7)
	assert_signal_not_emitted(_isci, "karar")


func test_sahne_kapanirken_hesap_beklenir() -> void:
	var isci: RakipIsci = RakipIsci.new()
	add_child(isci)
	var arama: Arama = _arama()
	isci.dusun(arama)
	remove_child(isci)
	assert_true(arama.adim(1), "arama durdu")
	isci.free()
