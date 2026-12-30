extends GutTest
## Android'in animasyon ölçeği: yalnız okunmuş 0 hareketi azaltır, okunamayan her şey azaltmaz.

var _eski: Array[Callable] = [Cihaz.calisan_bul, Cihaz.ayarlar_bul, Cihaz.istisna_oku]
var _motorda: bool = DisplayServer.accessibility_should_reduce_animation() == 1


func after_each() -> void:
	Cihaz.calisan_bul = _eski[0]
	Cihaz.ayarlar_bul = _eski[1]
	Cihaz.istisna_oku = _eski[2]


func _android(olcek: Variant) -> SahteAndroid:
	var android: SahteAndroid = SahteAndroid.new()
	android.olcek = olcek
	Cihaz.calisan_bul = func() -> Object: return android
	Cihaz.ayarlar_bul = func() -> Object: return android
	Cihaz.istisna_oku = func() -> Object: return null
	return android


func _bilinmiyor(neden: String) -> void:
	assert_false(Cihaz.animasyon_kapali(), neden)
	assert_eq(Cihaz.az_hareket(), _motorda, neden + ": yalnız motorun sözü geçer")


func test_olcegi_sifir_olan_telefonda_hareket_azalir() -> void:
	var android: SahteAndroid = _android(0.0)
	assert_true(Cihaz.az_hareket(), "motor 0 dese de")
	assert_eq(android.sorulan, ["animator_duration_scale", 1.0])
	assert_string_ends_with(Cihaz.hareket_ozeti(), " olcek=0.0")


func test_sifir_olmayan_olcekte_hareket_kalir() -> void:
	for olcek: float in [1.0, 0.5, 10.0]:
		_android(olcek)
		_bilinmiyor(str(olcek))
	_android(1.0)
	assert_string_ends_with(Cihaz.hareket_ozeti(), " olcek=1.0")


func test_bos_yanlis_turde_ve_sonsuz_deger_hareketi_azaltmaz() -> void:
	for olcek: Variant in [null, false, 0, "", "0", [], NAN, INF, -INF]:
		_android(olcek)
		_bilinmiyor(var_to_str(olcek))


## JNI, istisna atan çağrıdan 0 döndürür: değer okunmuş sayılmaz.
func test_istisna_atan_cagrinin_sifiri_sayilmaz() -> void:
	_android(0.0)
	Cihaz.istisna_oku = func() -> Object: return RefCounted.new()
	_bilinmiyor("istisna")
	assert_string_ends_with(Cihaz.hareket_ozeti(), " olcek=yok")


func test_calisan_tekil_yoksa_hareket_kalir() -> void:
	_android(0.0)
	Cihaz.calisan_bul = func() -> Object: return null
	_bilinmiyor("tekil yok")


func test_baglam_yoksa_hareket_kalir() -> void:
	_android(0.0).baglam_var = false
	_bilinmiyor("bağlam yok")


func test_cozucu_yoksa_hareket_kalir() -> void:
	_android(0.0).cozucu_var = false
	_bilinmiyor("çözücü yok")


func test_ayar_sinifi_yoksa_hareket_kalir() -> void:
	_android(0.0)
	Cihaz.ayarlar_bul = func() -> Object: return null
	_bilinmiyor("sınıf yok")


func test_android_disinda_sorulmaz() -> void:
	var olcek: Variant = Cihaz.animasyon_olcegi()
	assert_true(olcek == null)


## Çalışan tekil, bağlam, çözücü ve ayar sınıfı bir arada.
class SahteAndroid:
	extends RefCounted
	var olcek: Variant
	var baglam_var: bool = true
	var cozucu_var: bool = true
	var sorulan: Array

	func getApplicationContext() -> Object:  # gdlint: ignore=function-name
		return self if baglam_var else null

	func getContentResolver() -> Object:  # gdlint: ignore=function-name
		return self if cozucu_var else null

	# gdlint: ignore=function-name
	func getFloat(_cozucu: Object, ad: String, yoksa: float) -> Variant:
		sorulan = [ad, yoksa]
		return olcek
