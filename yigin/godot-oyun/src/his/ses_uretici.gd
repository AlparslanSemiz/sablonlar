class_name SesUretici
extends RefCounted
## Kısa sesleri formülle üretir: ses dosyası, dolayısıyla lisansı ve paket yükü yoktur. Üretim
## örnek başına bir çağrıdır; sesler bir kez üretilip saklanır.

const HIZ: int = 22050


## Perdesi `bas`tan `bitis`e kayan, sönen ton (Hz). İkisi eşitse düz nota.
static func ton(bas: float, bitis: float, sure: float) -> AudioStreamWAV:
	var dalga: Callable = func(t: float) -> float:
		var oran: float = t / sure
		var evre: float = TAU * t * (bas + (bitis - bas) * oran * 0.5)
		var zarf: float = minf(oran * 20.0, 1.0) * pow(1.0 - oran, 1.5)
		return (sin(evre) + 0.3 * sin(evre * 2.0)) * zarf * 0.6
	return uret(sure, dalga)


static func akor(perdeler: Array[float], sure: float) -> AudioStreamWAV:
	var dalga: Callable = func(t: float) -> float:
		var toplam: float = 0.0
		for perde: float in perdeler:
			toplam += sin(TAU * perde * t) + 0.25 * sin(TAU * perde * 2.0 * t)
		return 0.7 * toplam / perdeler.size() * minf(t * 100.0, 1.0) * pow(1.0 - t / sure, 1.4)
	return uret(sure, dalga)


## Sönen gürültü: hışırtı, patlama. `keskin` 0-1, büyüdükçe tizleşir. Her seferinde aynı ses.
static func hisirti(sure: float, keskin: float) -> AudioStreamWAV:
	var rng: RandomNumberGenerator = RandomNumberGenerator.new()
	rng.seed = 11
	var son: Array[float] = [0.0]
	var dalga: Callable = func(t: float) -> float:
		son[0] += (rng.randf_range(-1.0, 1.0) - son[0]) * keskin
		return 0.6 * son[0] / sqrt(keskin) * minf(t * 200.0, 1.0) * pow(1.0 - t / sure, 2.0)
	return uret(sure, dalga)


## Oyunun kendi formülü: saniyeyi alır, -1 ile 1 arası değer döner.
static func uret(sure: float, dalga: Callable) -> AudioStreamWAV:
	var adet: int = int(HIZ * sure)
	var veri: PackedByteArray = []
	veri.resize(adet * 2)
	for sira: int in adet:
		var deger: float = dalga.call(sira / float(HIZ))
		var bitis: float = minf((adet - sira) / 200.0, 1.0)  # sonda tık sesi olmasın
		veri.encode_s16(sira * 2, int(clampf(deger * bitis, -1.0, 1.0) * 32000.0))
	var ses: AudioStreamWAV = AudioStreamWAV.new()
	ses.format = AudioStreamWAV.FORMAT_16_BITS
	ses.mix_rate = HIZ
	ses.data = veri
	return ses
