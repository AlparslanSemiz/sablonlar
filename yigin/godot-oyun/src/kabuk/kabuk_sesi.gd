class_name KabukSesi
extends RefCounted
## Ses ve müzik: godot_sound_manager'ı tek örnekle tutar. Autoload değildir ki `-s` ile koşan
## robot ve görüntü betikleri de derlensin. Açık-kapalı kararı ses yolundadır (Kabuk susturur).

const Yonetici: GDScript = preload("res://addons/sound_manager/sound_manager.gd")
const YOL: String = "Ses"
const MUZIK_YOLU: String = "Muzik"
const PERDE_SAPMASI: float = 0.04

static var yonetici: Yonetici
## Düğme sesi; kabuğun ve oyunun düğmeleri aynısını çalar. Oyun `acilis.tscn`de verir.
static var tik: AudioStream


## Kabuk açılışta çağırır; yönetici kabukla yaşar.
static func kur(kabuk: Node, tik_sesi: AudioStream) -> void:
	kapat()
	tik = tik_sesi
	yonetici = Yonetici.new()
	yonetici.set_default_sound_bus(YOL)
	yonetici.set_default_ui_sound_bus(YOL)
	yonetici.set_default_ambient_sound_bus(YOL)
	yonetici.set_default_music_bus(MUZIK_YOLU)
	kabuk.add_child(yonetici)


## Eklenti kendini Engine'e kaydeder ama silmez.
static func kapat() -> void:
	yonetici = null
	if Engine.has_singleton("SoundManager"):
		Engine.unregister_singleton("SoundManager")


## Hafif oynatarak çalar ki aynı ses makine gibi yinelenmesin. Kabuk yoksa null.
static func cal(ses: AudioStream, perde: float = 1.0) -> AudioStreamPlayer:
	return cal_tam(ses, perde * randf_range(1.0 - PERDE_SAPMASI, 1.0 + PERDE_SAPMASI))


## Ezgi için: perde tam verildiği gibidir.
static func cal_tam(ses: AudioStream, perde: float = 1.0) -> AudioStreamPlayer:
	return yonetici.play_sound_with_pitch(ses, perde) if yonetici != null else null


## Duraklatılmış ekranda da duyulur.
static func tikla() -> void:
	if yonetici != null and tik != null:
		yonetici.play_ui_sound(tik)


## Çalan müziğin yerine yumuşak geçer.
static func muzik(ses: AudioStream, gecis: float = 1.0) -> void:
	if yonetici != null:
		yonetici.play_music(ses, gecis)


## Kapanış betiği sesin bitmesini bekler; çalan ses motorun çıkışında sızıntı sayılır.
static func caliyor() -> bool:
	if yonetici == null:
		return false
	var calanlar: Array[AudioStreamPlayer] = yonetici.sound_effects.busy_players
	return not (calanlar + yonetici.ui_sound_effects.busy_players).is_empty()


## Ses yolu projede yoksa kurulur; oyun `KabukSesi` ile çalar ya da çalarını bu yola bağlar.
static func ac(yol: StringName, acik: bool) -> void:
	if AudioServer.get_bus_index(yol) < 0:
		AudioServer.add_bus()
		AudioServer.set_bus_name(AudioServer.bus_count - 1, yol)
	AudioServer.set_bus_mute(AudioServer.get_bus_index(yol), not acik)
