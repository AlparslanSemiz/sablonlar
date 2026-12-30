class_name LaunchCover
extends Control
## Motorun açılış görüntüsünün aynısı (renk ve resim project.godot `boot_splash`ten, aynı yer ve
## boy): oyun arkada kurulup ilk kareleri çizilene dek durur, sonra solar. Geçiş görünmez.

signal lifted

## Kurma en çok bu kadar beklenir (sn); kalanı oyun sürerken biter.
const MAX_WAIT: float = 0.7
## Oyunun ilk kareleri de arkada çizilir.
const HIDDEN_FRAMES: int = 2
const FADE: float = 0.18
const COLOR_SETTING: String = "application/boot_splash/bg_color"
const IMAGE_SETTING: String = "application/boot_splash/image"

## Görüntü yalnız gerçek açılışta sürer; test ve robot oyunu hemen görür, isteyen bunu açar.
static var forced: bool = false

var _behind: CanvasItem
var _work: Callable
var _waited: float = 0
var _frames: int = -1
var _image: Texture2D


## Gerçek açılış değilse boş döner.
static func raise_over(shell: Control, work: Callable, layer: int) -> LaunchCover:
	if not forced and shell.get_tree().current_scene != shell:
		return null
	var cover: LaunchCover = LaunchCover.new(shell, work)
	var top: CanvasLayer = CanvasLayer.new()
	top.layer = layer
	shell.add_child(top)
	top.add_child(cover)
	return cover


## behind: perde kalkana dek çizilmeyen. work: her kare çağrılır, hazır olunca `true` döner.
func _init(behind: CanvasItem, work: Callable) -> void:
	_behind = behind
	_work = work
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var path: String = ProjectSettings.get_setting(IMAGE_SETTING)
	if ResourceLoader.exists(path):
		_image = load(path)
	_behind.hide()


func _process(dt: float) -> void:
	if _frames < 0:
		_waited += minf(dt, 0.1)
		if _work.call() or _waited >= MAX_WAIT:
			_behind.show()
			_frames = 0
		return
	_frames += 1
	if _frames > HIDDEN_FRAMES:
		_lift()


func _lift() -> void:
	set_process(false)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	lifted.emit()
	var fade: Tween = create_tween()
	fade.tween_property(self, "modulate:a", 0.0, FADE)
	fade.tween_callback(queue_free)


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), ProjectSettings.get_setting(COLOR_SETTING) as Color)
	if _image != null:
		draw_texture_rect(_image, image_rect(size), false)


## Motorun yerleştirdiği gibi: kare resim ortada, kısa kenara sığar.
static func image_rect(view: Vector2) -> Rect2:
	var side: float = minf(view.x, view.y)
	return Rect2((view - Vector2(side, side)) / 2, Vector2(side, side))
