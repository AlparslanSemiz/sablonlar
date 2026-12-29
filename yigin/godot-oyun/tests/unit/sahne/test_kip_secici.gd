extends GutTest
## Kip düğmeleri: dokununca tek seçili kalır, oyunun seçtiği sessizce görünür.

const KIPLER: Array[String] = ["BIR", "IKI", "UC"]

var _secici: KipSecici


func before_each() -> void:
	_secici = add_child_autofree(KipSecici.new())
	_secici.kur(KIPLER, Tepki.PALET)
	watch_signals(_secici)


func _bas(sira: int) -> void:
	var dugme: OyunDugmesi = _secici.get_child(sira)
	dugme.button_pressed = not dugme.button_pressed
	dugme.pressed.emit()


func _secililer() -> Array[int]:
	var sonuc: Array[int] = []
	for sira: int in _secici.get_child_count():
		if (_secici.get_child(sira) as OyunDugmesi).button_pressed:
			sonuc.append(sira)
	return sonuc


func test_dokunulan_tek_secili_kalir() -> void:
	_secici.goster(0)
	assert_signal_not_emitted(_secici, "secildi")
	assert_eq(_secililer(), [0] as Array[int])
	_bas(2)
	assert_signal_emitted_with_parameters(_secici, "secildi", [2])
	assert_eq(_secililer(), [2] as Array[int])


func test_seciliye_yeniden_basmak_bir_sey_degistirmez() -> void:
	_secici.goster(1)
	_bas(1)
	assert_signal_not_emitted(_secici, "secildi")
	assert_eq(_secililer(), [1] as Array[int])


func test_dugmeler_esit_genislikte() -> void:
	_secici.size = Vector2(320, 48)
	await wait_process_frames(2)
	var ilk: float = (_secici.get_child(0) as Control).size.x
	for dugme: Control in _secici.get_children():
		assert_almost_eq(dugme.size.x, ilk, 1.0)
	assert_eq(str(_secici.get_child(1).name), "IKI")
