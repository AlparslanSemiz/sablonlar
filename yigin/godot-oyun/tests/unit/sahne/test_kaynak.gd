extends GutTest
## Hiçbir sahnenin kullanmadığı betik de derlenir: tipsiz ölü dosya burada kırmızıdır.


func _betikler(dizin: String) -> Array[String]:
	var bulunan: Array[String] = []
	for ad: String in DirAccess.get_files_at(dizin):
		if ad.ends_with(".gd"):
			bulunan.append(dizin.path_join(ad))
	for alt: String in DirAccess.get_directories_at(dizin):
		bulunan.append_array(_betikler(dizin.path_join(alt)))
	return bulunan


func test_src_altindaki_her_betik_derlenir() -> void:
	var betikler: Array[String] = _betikler("res://src")
	assert_has(betikler, "res://src/ana/ana.gd")
	for yol: String in betikler:
		var betik: GDScript = load(yol)
		assert_true(betik != null and (betik.can_instantiate() or betik.is_abstract()), yol)
