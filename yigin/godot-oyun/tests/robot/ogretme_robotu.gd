class_name OgretmeRobotu
extends RefCounted
## Oyunu bilmeyen oyuncu: kuralı ve tahtayı sormaz, yalnız ekrandaki eli izler, gerçek dokunuşla
## gösterdiğini yapar. Döndüğü metin boş değilse öğretme oyuncuyu yolda bırakıyordur.

## El bir adımda en çok bu kadar kez izlenir; dalgın oyuncu bir kez kaçırabilir.
const DENEME: int = 3
const BEKLE: int = 4


static func oyna(kok: Node, ogretme: Ogretme) -> String:
	while not ogretme.bitti_mi():
		var adim: int = ogretme.sira
		var ad: String = "adım %d (%s)" % [adim + 1, ogretme.ipucu()]
		for deneme: int in DENEME:
			var el: ElIpucu = _gorunen_el(kok)
			if el == null:
				return ad + ": ekranda ipucu yok"
			if not _ekranda(el):
				return ad + ": ipucu ekranın dışında"
			await _izle(el)
			if ogretme.sira != adim:
				break
		if ogretme.sira == adim:
			return ad + ": ipucu izlendi, adım geçilmedi"
	return "" if _gorunen_el(kok) == null else "öğretme bitti, ipucu hâlâ ekranda"


static func _gorunen_el(kok: Node) -> ElIpucu:
	for aday: Node in kok.find_children("*", "ElIpucu", true, false):
		var el: ElIpucu = aday
		if el.is_visible_in_tree():
			return el
	return null


static func _ekranda(el: ElIpucu) -> bool:
	var pencere: Rect2 = Rect2(Vector2.ZERO, el.get_window().size)
	var donusum: Transform2D = (
		el.get_viewport().get_screen_transform() * el.get_global_transform_with_canvas()
	)
	for yer: Vector2 in el.yol():
		if not pencere.has_point(donusum * yer):
			return false
	return true


static func _izle(el: ElIpucu) -> void:
	var yol: PackedVector2Array = el.yol()
	var parmak: Parmak = Parmak.new(el)
	for yer: Vector2 in yol:
		parmak.kay(yer)
		await _bekle(el)
	parmak.kaldir(yol[-1])
	await _bekle(el)


static func _bekle(el: ElIpucu) -> void:
	for kare: int in BEKLE:
		await el.get_tree().process_frame
