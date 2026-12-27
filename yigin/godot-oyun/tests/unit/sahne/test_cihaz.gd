extends GutTest
## Android'in "animasyonları kaldır" ayarı: motorun cevabına değil, `ValueAnimator`a bakılır.

var _eski: Callable = Cihaz.animator_bul


func after_each() -> void:
	Cihaz.animator_bul = _eski


func _android(animator: Object) -> void:
	Cihaz.animator_bul = func() -> Object: return animator


func test_animasyonu_kapali_telefonda_hareket_azalir() -> void:
	_android(SahteAnimator.new(false))
	assert_eq(Cihaz.animasyon(), 0)
	assert_true(Cihaz.az_hareket(), "motor 0 dese de")
	assert_string_ends_with(Cihaz.hareket_ozeti(), " animasyon=0")


## Android 8 öncesinde sınıf vardır, işlev yoktur; Android dışında sınıf da yoktur.
func test_animator_soylemiyorsa_motora_sorulur() -> void:
	var motorda: bool = DisplayServer.accessibility_should_reduce_animation() == 1
	for animator: Object in [SahteAnimator.new(true), SahteAnimator.new(false, false), null]:
		_android(animator)
		assert_eq(Cihaz.az_hareket(), motorda)
	assert_eq(Cihaz.animasyon(), -1)
	_android(SahteAnimator.new(false, false))
	assert_eq(Cihaz.animasyon(), -1, "olmayan işlev çağrılmaz")
	_android(SahteAnimator.new(true))
	assert_eq(Cihaz.animasyon(), 1)


func test_android_disinda_java_aranmaz() -> void:
	var animator: Object = Cihaz.animator_bul.call()
	assert_null(animator)


class SahteAnimator:
	extends RefCounted
	var _acik: bool
	var _var: bool

	func _init(acik: bool, islev_var: bool = true) -> void:
		_acik = acik
		_var = islev_var

	func has_java_method(ad: StringName) -> bool:
		return _var and ad == &"areAnimatorsEnabled"

	func areAnimatorsEnabled() -> bool:  # gdlint: ignore=function-name
		return _acik
