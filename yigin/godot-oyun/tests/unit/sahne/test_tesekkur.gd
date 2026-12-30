extends KabukTesti
## Ayarlar > Teşekkürler: oyunun atfı ve paketteki her lisansın metni okunur, parmakla kayar.


class AtifliOyun:
	extends SahteOyun

	func tesekkurler() -> String:
		return "Kural: birinin oyunu (%s)" % TranslationServer.get_locale()


func test_metin_oyunun_atfiyla_baslar_motorla_ve_eklentilerle_surer() -> void:
	var metin: String = TesekkurYazisi.metin("Atıf")
	assert_string_starts_with(metin, "Atıf\n\nGodot Engine\n")
	assert_string_contains(metin, "Juan Linietsky")
	for eklenti: String in ["Juicee\nMIT License", "Sound Manager\n"]:
		assert_string_contains(metin, eklenti)
	assert_string_starts_with(TesekkurYazisi.metin(""), "Godot Engine\n")


func test_ayarlardan_acilir_kayar_ve_geri_doner() -> void:
	var sahne: PackedScene = PackedScene.new()
	var kok: AtifliOyun = AtifliOyun.new()
	assert_eq(sahne.pack(kok), OK)
	kok.free()
	ac(sahne)
	await dokun("KABUK_DURAKLAT")
	await dokun("KABUK_AYARLAR")
	await dokun("KABUK_TESEKKUR")
	assert_eq(kabuk.akis.ustte(), KabukAkisi.Ekran.TESEKKUR)
	var yazi: TesekkurYazisi = kabuk.find_children("*", "TesekkurYazisi", true, false)[0]
	var dil: String = TranslationServer.get_locale()
	assert_string_starts_with(yazi._yazi.text, "Kural: birinin oyunu (%s)" % dil)
	await wait_seconds(KabukArayuzu.KILIT + 0.05)
	var orta: Vector2 = piksel(yazi).get_center()
	_parmak(orta, true)
	for adim: int in 10:
		var kayis: InputEventScreenDrag = InputEventScreenDrag.new()
		kayis.relative = Vector2(0, -15)
		kayis.position = orta + kayis.relative * (adim + 1)
		Input.parse_input_event(kayis)
		await wait_process_frames(1)
	_parmak(orta + Vector2(0, -150), false)
	assert_gt(yazi.scroll_vertical, 50, "parmakla kayar")
	kabuk._on_ayar_secildi("dil")
	var oteki: String = "tr" if dil == "en" else "en"
	assert_string_starts_with(yazi._yazi.text, "Kural: birinin oyunu (%s)" % oteki)
	await dokun("KABUK_GERI")
	assert_eq(kabuk.akis.ustte(), KabukAkisi.Ekran.AYARLAR)


func _parmak(yer: Vector2, basili: bool) -> void:
	var olay: InputEventScreenTouch = InputEventScreenTouch.new()
	olay.position = yer
	olay.pressed = basili
	Input.parse_input_event(olay)
