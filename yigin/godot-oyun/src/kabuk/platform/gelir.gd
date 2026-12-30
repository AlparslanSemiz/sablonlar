class_name Gelir
extends RefCounted
## Reklam ve satın almanın oyuna görünen yüzü. Oyun eklentiyi tanımaz; parça kapalıysa her soru
## "yok" der ve oyun sürer. Hiçbir işlev beklemez, sonuç sinyalle gelir.

signal odul_kazanildi(yer: StringName)
## Ürün oyuncunundur ve yazılmıştır; her işlem bir kez. Tükenen üründe (jeton) sayacı oyun artırır.
signal urun_verildi(urun_id: StringName, islem_id: String)

var _reklam: ReklamArkasi
var _magaza: MagazaArkasi
var _kayit: Kayit
var _sahiplik: Sahiplik = Sahiplik.new()


## `kayit` null ise sahiplik yalnız bellekte durur (test, robot).
func _init(kayit: Kayit, reklam: ReklamArkasi, magaza: MagazaArkasi) -> void:
	_kayit = kayit
	_reklam = reklam if reklam != null else ReklamArkasi.new()
	_magaza = magaza if magaza != null else MagazaArkasi.new()
	if _kayit != null:
		_sahiplik.yukle(_kayit.oku())
	_reklam.odul_kazanildi.connect(odul_kazanildi.emit)
	_magaza.satin_alindi.connect(_on_satin_alindi)


static func ac(kayit_yolu: String) -> Gelir:
	return Gelir.new(
		Kayit.new(kayit_yolu, 1, func(_eski: int, veri: Dictionary) -> Dictionary: return veri),
		Parcalar.ac("reklam") as ReklamArkasi,
		Parcalar.ac("satin_alma") as MagazaArkasi
	)


## Ödüllü reklam şimdi gösterilebilir; düğmesi buna göre görünür.
func hazir_mi() -> bool:
	return _reklam.hazir_mi()


## `false`: reklam yok, oyun sürer. Ödül `odul_kazanildi` ile gelir, hiç gelmeyebilir.
func odullu_goster(yer: StringName) -> bool:
	return _reklam.hazir_mi() and _reklam.odullu_goster(yer)


func gecis_goster(yer: StringName) -> void:
	_reklam.gecis_goster(yer)


## `false`: mağaza yok. Ürün `urun_verildi` ile gelir.
func satin_al(urun_id: StringName) -> bool:
	return _magaza.satin_al(urun_id)


func geri_yukle() -> void:
	_magaza.geri_yukle()


## Cihazdaki kayıttan; internetsiz de bilir.
func sahip_mi(urun_id: StringName) -> bool:
	return _sahiplik.sahip_mi(urun_id)


## Önce yazılır, sonra verilir. Yazılamazsa mağazaya teslim denmez ki işlem yeniden gelsin.
func _on_satin_alindi(urun_id: StringName, islem_id: String) -> void:
	var yeni: bool = _sahiplik.isle(urun_id, islem_id)
	if yeni and _kayit != null and not _kayit.yaz(_sahiplik.sozluk()):
		_sahiplik.geri_al(islem_id)
		push_warning("sahiplik yazilamadi")
		return
	if yeni:
		urun_verildi.emit(urun_id, islem_id)
	if _sahiplik.islendi_mi(islem_id):
		_magaza.teslim_edildi(islem_id)
