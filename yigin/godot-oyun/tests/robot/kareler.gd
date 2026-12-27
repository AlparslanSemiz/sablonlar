extends SceneTree
## Bir hamlenin anları tek resimde: dokunmadan önce (el ipucu), sonra patlama. Tepkinin sırasını
## ve boyunu gözle denetlemek için.
## godot --resolution 390x844 --position 6000,6000 --fixed-fps 60 -s tests/robot/kareler.gd -- <png>

const TOHUM: int = 7
## Dokunuştan sonra kaçıncı karede bakılır; ilki dokunmadan öncedir.
const ANLAR: Array[int] = [0, 2, 5, 9, 15, 24, 40]


func _initialize() -> void:
	_cek.call_deferred()


func _cek() -> void:
	seed(TOHUM)
	var sahne: PackedScene = load("res://src/ana/acilis.tscn")
	var kabuk: Kabuk = sahne.instantiate()
	kabuk.kayit_yolu = "user://deneme/kareler-%d.kbk" % OS.get_process_id()
	root.add_child(kabuk)
	var ana: Ana = kabuk.oyun
	ana.basla(TOHUM)
	await _bekle(40)
	var boy: Vector2i = root.size
	var serit: Image = Image.create_empty(boy.x * ANLAR.size(), boy.y, false, Image.FORMAT_RGBA8)
	var parmak: Parmak = Parmak.new(ana)
	var yer: Vector2 = ana.hucre_yeri(Strateji.new("acgozlu", TOHUM).sec(ana.tur))
	for sira: int in ANLAR.size():
		if sira == 1:
			parmak.bas(yer)
			parmak.kaldir(yer)
		await _bekle(ANLAR[sira] - (ANLAR[sira - 1] if sira > 0 else 0))
		await RenderingServer.frame_post_draw
		var kare: Image = root.get_texture().get_image()
		kare.convert(Image.FORMAT_RGBA8)
		serit.blit_rect(kare, Rect2i(Vector2i.ZERO, boy), Vector2i(boy.x * sira, 0))
	await Kapanis.bekle(self)
	quit(serit.save_png(OS.get_cmdline_user_args()[0]))


func _bekle(kac: int) -> void:
	for kare: int in kac:
		await process_frame
