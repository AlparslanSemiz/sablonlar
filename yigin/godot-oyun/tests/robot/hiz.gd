extends SceneTree
## Kare hızı: uygulamayı açar, gerçek dokunuşla oynar, üç satır yazar: açılış, ilk hamle, oyun.
## godot --resolution 390x844 --position 6000,6000 --disable-vsync -s tests/robot/hiz.gd

const TOHUM: int = 7
const HAMLE: int = 60
const ACILIS_KARESI: int = 60
## Bir hamlenin sesi, taneleri ve sarsıntısı bu kadar karede ölçülür.
const HAMLE_KARESI: int = 30

var _kabuk: Kabuk
var _son: int


func _initialize() -> void:
	_olc.call_deferred()


func _olc() -> void:
	root.mouse_passthrough = true  # masaüstündeki gerçek fare koşuya karışmasın
	_son = Time.get_ticks_usec()
	var sahne: PackedScene = load("res://src/ana/acilis.tscn")
	_kabuk = sahne.instantiate()
	_kabuk.kayit_yolu = "user://deneme/hiz-%d.kbk" % OS.get_process_id()
	root.add_child(_kabuk)
	var acilis: KareOzeti = KareOzeti.new()
	await _say(ACILIS_KARESI, acilis)
	print("HIZ acilis: ", acilis.metin())
	var ana: Ana = _kabuk.oyun
	ana.basla(TOHUM)
	var strateji: Strateji = Strateji.new("acgozlu", TOHUM)
	var ilk: KareOzeti = KareOzeti.new()
	await _hamle(ana, strateji, ilk)
	print("HIZ ilk hamle: ", ilk.metin())
	var oyun: KareOzeti = KareOzeti.new()
	for sira: int in HAMLE:
		if ana.tur.bitti_mi():
			ana.baslat()
		await _hamle(ana, strateji, oyun)
	print("HIZ oyun: ", oyun.metin())
	_kabuk.queue_free()
	await process_frame
	quit()


func _hamle(ana: Ana, strateji: Strateji, ozet: KareOzeti) -> void:
	var parmak: Parmak = Parmak.new(ana)
	var yer: Vector2 = ana.hucre_yeri(strateji.sec(ana.tur))
	var iz: String = ana.tur.iz()
	parmak.bas(yer)
	await _say(3, ozet)
	parmak.kaldir(yer)
	await _say(HAMLE_KARESI, ozet)
	if ana.tur.iz() == iz:
		push_error("dokunuş hamleye dönmedi")


func _say(kac: int, ozet: KareOzeti) -> void:
	for kare: int in kac:
		await process_frame
		var simdi: int = Time.get_ticks_usec()
		ozet.ekle((simdi - _son) / 1000.0)
		_son = simdi
