extends GutTest
## Açılış görüntüsü oyunu ilk kareleri çizilene dek örter, sonra kalkar.

var _calls: int
var _behind: Node2D


func before_each() -> void:
	_calls = 0
	_behind = add_child_autofree(Node2D.new())


func _cover(ready_after: int) -> LaunchCover:
	var work: Callable = func() -> bool:
		_calls += 1
		return _calls >= ready_after
	return LaunchCover.new(_behind, work)


func test_resim_ortada_ve_kisa_kenara_sigar() -> void:
	assert_eq(LaunchCover.image_rect(Vector2(400, 900)), Rect2(0, 250, 400, 400))
	assert_eq(LaunchCover.image_rect(Vector2(1280, 720)), Rect2(280, 0, 720, 720))


func test_oyun_hazir_olunca_arkada_cizilir_sonra_kalkar() -> void:
	var cover: LaunchCover = _cover(3)
	watch_signals(cover)
	add_child(cover)
	cover.set_process(false)
	assert_false(_behind.visible)
	cover._process(0.01)
	cover._process(0.01)
	assert_false(_behind.visible, "iş bitmedi")
	cover._process(0.01)
	assert_true(_behind.visible, "ilk kareler arkada çizilir")
	for i: int in LaunchCover.HIDDEN_FRAMES:
		cover._process(0.01)
	assert_signal_not_emitted(cover, "lifted")
	cover._process(0.01)
	assert_signal_emitted(cover, "lifted")
	assert_eq(_calls, 3, "hazır olduktan sonra iş yinelenmez")
	await wait_seconds(LaunchCover.FADE + 0.2)
	assert_false(is_instance_valid(cover), "solup gitti")


func test_bitmeyen_is_sonsuza_dek_beklenmez() -> void:
	var cover: LaunchCover = autofree(_cover(1000))
	for i: int in ceili(LaunchCover.MAX_WAIT / 0.1) + 1:
		cover._process(5.0)
	assert_true(_behind.visible)
	assert_between(_calls, 6, 9, "takılan kare en çok 0,1 sn sayılır")
