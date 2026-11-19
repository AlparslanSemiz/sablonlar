extends GutTest

const ANA: PackedScene = preload("res://src/ana/ana.tscn")


func test_surum_project_godot_tek_kaynaktan() -> void:
	var beklenen: String = str(ProjectSettings.get_setting("application/config/version"))
	assert_ne(beklenen, "")
	var ana: Node2D = add_child_autofree(ANA.instantiate())
	var etiket: Label = ana.get_node("Etiket")
	assert_string_contains(etiket.text, "v" + beklenen)


func test_ui_accept_puan_ekler() -> void:
	var ana: Node2D = add_child_autofree(ANA.instantiate())
	var olay: InputEventAction = InputEventAction.new()
	olay.action = "ui_accept"
	olay.pressed = true
	Input.parse_input_event(olay)
	await wait_physics_frames(2)
	var etiket: Label = ana.get_node("Etiket")
	assert_string_ends_with(etiket.text, "| 1")
