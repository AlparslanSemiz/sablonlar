class_name Ezgi
extends RefCounted
## Art arda gelen başarıların yükselen notası: beş sesli dizide yan yana iki basamak hep uyumludur.

const DIZI: Array[int] = [0, 2, 4, 7, 9]
## Bundan sonra yükselmez, kulak yormaz.
const EN_TIZ: int = 12


## `sira` 0'dan başlar; sesin çalınacağı perde (1 kendi yüksekliği, 2 bir sekizli yukarısı).
static func perde(sira: int) -> float:
	var basamak: int = clampi(sira, 0, EN_TIZ)
	var sekizli: int = floori(basamak / float(DIZI.size()))
	return pow(2.0, sekizli + DIZI[basamak % DIZI.size()] / 12.0)
