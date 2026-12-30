class_name Parmak
extends RefCounted
## Robotun parmağı: oyuncunun geçtiği yoldan, gerçek dokunuş olayıyla. Yer, verilen parçanın
## kendi birimindedir.

var _parca: CanvasItem
var _basili: bool = false


func _init(parca: CanvasItem) -> void:
	_parca = parca


func bas(yer: Vector2) -> void:
	_dokun(yer, true)


## Basılı parmağı kaydırır; basılı değilse basar.
func kay(yer: Vector2) -> void:
	if not _basili:
		bas(yer)
		return
	var olay: InputEventScreenDrag = InputEventScreenDrag.new()
	olay.position = _piksel(yer)
	Input.parse_input_event(olay)


func kaldir(yer: Vector2) -> void:
	if _basili:
		_dokun(yer, false)


func _dokun(yer: Vector2, basili: bool) -> void:
	var olay: InputEventScreenTouch = InputEventScreenTouch.new()
	olay.position = _piksel(yer)
	olay.pressed = basili
	Input.parse_input_event(olay)
	_basili = basili


func _piksel(yer: Vector2) -> Vector2:
	var sahne: Transform2D = _parca.get_global_transform_with_canvas()
	return _parca.get_viewport().get_screen_transform() * sahne * yer
