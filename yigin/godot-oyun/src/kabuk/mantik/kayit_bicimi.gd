class_name KayitBicimi
extends RefCounted
## Kayıt dosyasının içi: imza, gövdenin SHA-256 özeti, gövde. Yarım ya da bozuk dosya özetten
## anlaşılır. Gövde `var_to_bytes`tır: tamsayı tamsayı kalır (JSON ondalığa çevirir), nesne taşımaz.

const IMZA: String = "KBK1"
const BASLIK: int = 36  # 4 imza + 32 özet


static func paketle(veri: Dictionary) -> PackedByteArray:
	var govde: PackedByteArray = var_to_bytes(veri)
	var paket: PackedByteArray = _baslik(govde)
	paket.append_array(govde)
	return paket


## Sağlam değilse boş sözlük.
static func coz(paket: PackedByteArray) -> Dictionary:
	var govde: PackedByteArray = paket.slice(BASLIK)
	if govde.is_empty() or paket.slice(0, BASLIK) != _baslik(govde):
		return {}
	var veri: Variant = bytes_to_var(govde)
	return veri if veri is Dictionary else {}


## Eski kaydı birer sürüm yükseltir: `adim(eski_surum, veri) -> Dictionary`. Sürümü okunmayan, bu
## oyundan yeni olan ya da adımı başarısız olan (boş dönen) kayıt boş sözlüktür.
static func yukselt(veri: Dictionary, hedef: int, adim: Callable) -> Dictionary:
	if not veri.get("surum") is int:
		return {}
	var surum: int = veri["surum"]
	if surum < 1 or surum > hedef:
		return {}
	var sonuc: Dictionary = veri.duplicate(true)
	while surum < hedef:
		var yeni: Variant = adim.call(surum, sonuc)
		if not yeni is Dictionary or yeni == {}:
			return {}
		sonuc = yeni
		surum += 1
		sonuc["surum"] = surum
	return sonuc


static func _baslik(govde: PackedByteArray) -> PackedByteArray:
	var ozet: HashingContext = HashingContext.new()
	ozet.start(HashingContext.HASH_SHA256)
	ozet.update(govde)
	var baslik: PackedByteArray = IMZA.to_ascii_buffer()
	baslik.append_array(ozet.finish())
	return baslik
