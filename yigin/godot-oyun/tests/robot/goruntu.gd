extends SceneTree
## Ana sahneyi sabit tohumla açar, birkaç hamle oynar ve pencerenin görüntüsünü PNG yazar.
## godot --resolution 390x844 --position 6000,6000 -s tests/robot/goruntu.gd -- <png yolu>

const TOHUM: int = 7
const HAMLE: int = 5
const BEKLE: int = 5
## Hamlelerin taneleri ve kayan parçalar durulur, tahta açık kalır.
const DURULMA: float = 1.5


func _initialize() -> void:
	_cek.call_deferred()


func _cek() -> void:
	var sahne: PackedScene = load("res://src/ana/ana.tscn")
	var ana: Ana = sahne.instantiate()
	root.add_child(ana)
	ana.basla(TOHUM)
	var strateji: Strateji = Strateji.new("acgozlu", TOHUM)
	for sira: int in HAMLE:
		ana._on_hucre_secildi(strateji.sec(ana.tur))
	await create_timer(DURULMA).timeout
	for kare: int in BEKLE:
		await process_frame
	await RenderingServer.frame_post_draw
	var hata: Error = root.get_texture().get_image().save_png(OS.get_cmdline_user_args()[0])
	quit(hata)
