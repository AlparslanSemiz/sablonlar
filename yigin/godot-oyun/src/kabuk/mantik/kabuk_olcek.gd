class_name KabukOlcek
extends RefCounted
## Kabuğun ölçüsü oyunun taslağından bağımsızdır: 1 birim en az 1 dp, büyük ekranda daha büyüktür.

const TASLAK: Vector2 = Vector2(390, 844)
## Yakınlaştırılmış ekranda bile paneller sığsın diye birim bundan az yer bırakacak kadar büyümez.
const EN_DAR: Vector2 = Vector2(320, 568)
const HEDEF: float = 48.0
const KENAR: float = 8.0


## Bir birimin pencere pikseli. `yogunluk`: cihazda 1 dp'nin pikseli.
static func birim(pencere: Vector2, yogunluk: float) -> float:
	var kisa: float = minf(pencere.x, pencere.y)
	var uzun: float = maxf(pencere.x, pencere.y)
	var ekrana_gore: float = minf(kisa / TASLAK.x, uzun / TASLAK.y)
	return minf(maxf(yogunluk, ekrana_gore), minf(kisa / EN_DAR.x, uzun / EN_DAR.y))


## Pikselle verilen çentiksiz alanı birime çevirir; boşsa bütün pencere.
static func alan(pencere: Vector2, guvenli: Rect2, birimi: float) -> Rect2:
	var butun: Rect2 = Rect2(Vector2.ZERO, pencere)
	var kutu: Rect2 = guvenli.intersection(butun) if guvenli.has_area() else butun
	return Rect2(kutu.position / birimi, kutu.size / birimi)


## Dikeyde sağ üst, yatayda sol üst köşe: oyunun kendi düzeni bu köşeyi boş bırakır.
static func duraklat_kutusu(guvenli_alan: Rect2, dikey: bool) -> Rect2:
	var x: float = guvenli_alan.end.x - HEDEF - KENAR if dikey else guvenli_alan.position.x + KENAR
	return Rect2(x, guvenli_alan.position.y + KENAR, HEDEF, HEDEF)
