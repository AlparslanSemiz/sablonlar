class_name Gecis
extends CanvasLayer
## Sahne geçişi: ekran altıgenlerle örtülür, `ortada` çağrılır, sonra açılır. Az harekette solar.
## Örtülüyken dokunma geçmez; geçiş sürerken gelen ikinci istek yok sayılır.

const GOLGE: Shader = preload("res://addons/gecis/transition.gdshader")
const SURE: float = 0.35
## Bir hücrenin köşelerine dek açıldığı ilerleme ve sonraki hücrenin gecikmesi (gölgenin sabiti).
const DOLU: float = 1.65
const GECIKME: float = 0.1
## Bir altıgenin yaklaşık boyu.
const HUCRE: float = 65.0

var _ortu: ColorRect = ColorRect.new()
var _hamur: ShaderMaterial = ShaderMaterial.new()
var _acik: float


func _init(renk: Color) -> void:
	layer = Kabuk.KATMAN + 100
	process_mode = Node.PROCESS_MODE_ALWAYS
	_hamur.shader = GOLGE
	var ayar: Dictionary[StringName, Variant] = {
		&"transition_type": 2,
		&"edges": 6,
		&"position": Vector2(0.5, 0.5),
		&"shape_feather": 0.02,
		&"progress_bias": Vector2.ONE,
	}
	for ad: StringName in ayar:
		_hamur.set_shader_parameter(ad, ayar[ad])
	_ortu.color = renk
	_ortu.visible = false
	add_child(_ortu)


func gec(ortada: Callable) -> void:
	if _ortu.visible:
		return
	var alan: Vector2 = _ortu.get_viewport_rect().size
	_ortu.size = alan
	_ortu.visible = true
	var izgara: Vector2 = (alan / HUCRE).ceil()
	_acik = acik(izgara)
	_hamur.set_shader_parameter(&"grid_size", izgara)
	_ortu.material = null if Ayarlar.gecerli.az_hareket else _hamur
	_ilerlet(0.0)
	var sira: Tween = create_tween()
	sira.tween_method(_ilerlet, 0.0, 1.0, SURE)
	sira.tween_callback(ortada)
	sira.tween_method(_ilerlet, 1.0, 0.0, SURE)
	sira.tween_callback(_ortu.hide)


## Ekranın bütünüyle açık olduğu ilerleme: sağ alttaki son hücre en geç açılır.
static func acik(izgara: Vector2) -> float:
	return DOLU + (izgara.x + izgara.y - 2.0) * GECIKME


func _ilerlet(oran: float) -> void:
	_hamur.set_shader_parameter(&"progress", _acik * (1.0 - oran))
	_ortu.modulate.a = oran if _ortu.material == null else 1.0
