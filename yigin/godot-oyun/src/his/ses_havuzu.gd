class_name SesHavuzu
extends Node
## Kısa sesleri çalar: kanallar sırayla kullanılır, her çalışta perde ve şiddet biraz oynar ki
## aynı ses makine gibi yinelenmesin. "Ses" ayarı kapalıyken çalmaz.

const KANAL: int = 8
const YOL: StringName = &"Ses"
const PERDE_SAPMASI: float = 0.04
const SIDDET_SAPMASI: float = 0.1

var _calarlar: Array[AudioStreamPlayer] = []
var _sira: int = 0


func _ready() -> void:
	for sira: int in KANAL:
		var calar: AudioStreamPlayer = AudioStreamPlayer.new()
		calar.bus = YOL
		add_child(calar)
		_calarlar.append(calar)


## Hafif oynatarak çalar. `guc` 0-1. Dönen çalar sürerken durdurulabilir ya da hızlandırılabilir.
func cal(ses: AudioStream, perde: float = 1.0, guc: float = 1.0) -> AudioStreamPlayer:
	var oynama: float = randf_range(1.0 - PERDE_SAPMASI, 1.0 + PERDE_SAPMASI)
	return cal_tam(ses, perde * oynama, guc * randf_range(1.0 - SIDDET_SAPMASI, 1.0))


## Perdesi oynamadan: ezgi ve akor.
func cal_tam(ses: AudioStream, perde: float = 1.0, guc: float = 1.0) -> AudioStreamPlayer:
	var calar: AudioStreamPlayer = _bos_calar()
	calar.stream = ses
	calar.pitch_scale = perde
	calar.volume_linear = guc
	if Ayarlar.gecerli.ses:
		calar.play()
	return calar


## Sıradaki boş kanal; hepsi çalıyorsa en eskisi susar.
func _bos_calar() -> AudioStreamPlayer:
	for deneme: int in KANAL:
		var aday: AudioStreamPlayer = _calarlar[(_sira + deneme) % KANAL]
		if not aday.playing:
			_sira = (_sira + deneme) % KANAL
			break
	var calar: AudioStreamPlayer = _calarlar[_sira]
	_sira = (_sira + 1) % KANAL
	return calar
