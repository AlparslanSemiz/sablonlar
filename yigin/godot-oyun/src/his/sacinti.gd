class_name Sacinti
extends Node2D
## Kısa ömürlü taneler: kıvılcım, konfeti, sayaca uçan yıldız. Tek düğüm bütün taneleri çizer;
## boşken hiçbir işi yoktur. Az harekette üçte bire iner.

## `varis`a giden her tane varınca.
signal vardi

## Takılan karede taneler sıçramasın.
const EN_COK_SURE: float = 0.05

static var _yuvarlak: Texture2D

## Aynı anda en çok; dolunca en eskisi gider. Oyun artırabilir: her tane bir çizim çağrısı değildir
## ama her karede yürür.
var en_cok: int = 160

var _taneler: Array[Tane] = []


func _ready() -> void:
	set_process(not _taneler.is_empty())


func adet() -> int:
	return _taneler.size()


func temizle() -> void:
	_taneler.clear()
	queue_redraw()


## `yer`den `kac` tane; `varis` verilirse hepsi oraya uçar ve varan her tane `vardi` yayar.
func sac(yer: Vector2, kac: int, bicim: SacintiBicimi, varis: Vector2 = Vector2.INF) -> void:
	if Ayarlar.gecerli.az_hareket and varis == Vector2.INF:
		kac = ceili(kac / 3.0)
	for sira: int in kac:
		var tane: Tane = Tane.new()
		var aci: float = bicim.yon + randf_range(-bicim.yayilma, bicim.yayilma)
		tane.yer = yer + Vector2.from_angle(randf() * TAU) * bicim.dagilma * sqrt(randf())
		tane.hiz = Vector2.from_angle(aci) * randf_range(bicim.hiz.x, bicim.hiz.y)
		tane.agirlik = bicim.agirlik
		tane.donus = randf_range(bicim.donus.x, bicim.donus.y)
		tane.boy = randf_range(bicim.boy.x, bicim.boy.y)
		tane.omur = randf_range(bicim.omur.x, bicim.omur.y)
		tane.yas = -bicim.gecikme * sira / kac
		tane.renk = bicim.renkler[sira % bicim.renkler.size()]
		tane.varis = varis
		tane.resim = bicim.resim if bicim.resim != null else _yuvarlagi_ver()
		_taneler.append(tane)
	if _taneler.size() > en_cok:
		_taneler = _taneler.slice(-en_cok)
	set_process(not _taneler.is_empty())


func _process(gecen: float) -> void:
	var kalan: Array[Tane] = []
	var varan: int = 0
	for tane: Tane in _taneler:
		if tane.ilerle(minf(gecen, EN_COK_SURE)):
			kalan.append(tane)
		elif tane.varis != Vector2.INF:
			varan += 1
	_taneler = kalan
	set_process(not _taneler.is_empty())
	queue_redraw()
	for sira: int in varan:
		vardi.emit()


func _draw() -> void:
	for tane: Tane in _taneler:
		if not tane.gorunur():
			continue
		var kutu: Vector2 = tane.resim.get_size() * tane.boy / tane.resim.get_width()
		draw_set_transform(tane.yer, tane.aci)
		var renk: Color = Color(tane.renk, tane.renk.a * tane.saydamlik())
		draw_texture_rect(tane.resim, Rect2(kutu * -0.5, kutu), false, renk)


static func _yuvarlagi_ver() -> Texture2D:
	if _yuvarlak == null:
		var renk: Gradient = Gradient.new()
		renk.offsets = [0.0, 0.85, 1.0]
		renk.colors = [Color.WHITE, Color.WHITE, Color(1, 1, 1, 0)]
		var resim: GradientTexture2D = GradientTexture2D.new()
		resim.gradient = renk
		resim.width = 32
		resim.height = 32
		resim.fill = GradientTexture2D.FILL_RADIAL
		resim.fill_from = Vector2(0.5, 0.5)
		resim.fill_to = Vector2(1.0, 0.5)
		_yuvarlak = resim
	return _yuvarlak
