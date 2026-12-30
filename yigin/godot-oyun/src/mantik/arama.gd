@abstract class_name Arama
extends RefCounted
## Bilgisayar rakibinin araması: iki kişilik, her şeyi görünen oyun için derinleşen alfa-beta.
## Oyun bunu genişletir, beş soruyu cevaplar: `_hamleler`, `_sonrasi`, `_sira`, `_kazanan`,
## `_deger`.
## Süre değil bakılan tahta sınırlıdır: aynı tohum her cihazda aynı hamleyi verir. Arama yarıda
## bırakılıp sürdürülür (`adim`), ayrı iş parçacığında ya da kareler arasında koşar (`RakipIsci`).

## `_kazanan` cevapları; öbürü kazanan oyuncunun numarasıdır.
const SURUYOR: int = -2  # gdmutant: ignore[numeric] öbür cevaplardan ayrı olması yeter
const BERABERE: int = -1
const KAZANC: int = 1 << 40  # gdmutant: ignore[numeric] her değerden büyük olması yeter
## Her sonuçtan büyük.
const SONSUZ: int = 1 << 50  # gdmutant: ignore[numeric] KAZANC'tan büyük olması yeter
## Sıralama anahtarında hamlenin yeri: hamle 0'dan başlar, bundan küçüktür.
## İkinin kuvvetidir.
const SIRA_YERI: int = 16384

## Bakılan tahta sayısı.
var bakilan: int
## Sonuna dek bitirilen derinlik.
var derinlik: int
## Şimdiye dek bulunan en iyi hamle; `bitti` olunca karardır. Oyun bitmişse -1.
var secilen: int
var bitti: bool

var _ben: int
var _butce: int
var _en_derin: int
var _yigin: Array[Dugum] = []
## Kalan derinliğe göre son budayan hamle: kardeş durumlarda da çoğu kez budar, önce o denenir.
var _kesen: PackedInt32Array = []


## Aramanın yarım kalan bir katı.
class Dugum:
	var tur: RefCounted
	var hamleler: PackedInt32Array
	var kalan: int
	var benim: bool
	var alfa: int = -SONSUZ
	var beta: int = SONSUZ
	var en_iyi: int
	## En iyi hamle; daha bakılmadıysa önceki derinliğinki.
	var bulunan: int
	## Sıradaki hamle.
	var yer: int = 0

	func _init(bu_tur: RefCounted, kalan_kat: int, sira_bende: bool) -> void:
		tur = bu_tur
		kalan = kalan_kat
		benim = sira_bende
		en_iyi = -SONSUZ if benim else SONSUZ


func _init(butce: int) -> void:
	_butce = butce


## Sıradaki oyuncunun hamleleri; oyun sürerken boş olamaz.
@abstract func _hamleler(tur: RefCounted) -> PackedInt32Array

## Hamle oynanmış kopya; `tur` değişmez.
@abstract func _sonrasi(tur: RefCounted, hamle: int) -> RefCounted

@abstract func _sira(tur: RefCounted) -> int

@abstract func _kazanan(tur: RefCounted) -> int

## Süren oyun `oyuncu` için ne kadar iyi; iki oyuncuda birbirinin eksisi, KAZANC'tan küçük.
@abstract func _deger(tur: RefCounted, oyuncu: int) -> int


## Eşit hamleler arasında tohum seçer. İş parçacığı `tur`u okur: oyunun kendisi değil kopyası
## verilir.
func baslat(tur: RefCounted, en_derin: int, tohum: int) -> void:
	_ben = _sira(tur)
	_en_derin = en_derin
	_kesen.resize(en_derin)
	_kesen.fill(-1)  # gdmutant: ignore[numeric] hamle olmaması yeter
	bakilan = 0
	derinlik = 0
	var kok: Dugum = Dugum.new(tur, 1, true)
	kok.hamleler = _karistir(_hamleler(tur), tohum)
	secilen = -1 if kok.hamleler.is_empty() else kok.hamleler[0]
	bitti = kok.hamleler.size() < 2
	kok.bulunan = secilen
	_yigin = [kok]


## En çok `en_cok` tahtaya (son sıralama kadar aşabilir) bakıp durur; arama bittiyse `true`.
func adim(en_cok: int) -> bool:
	var son: int = bakilan + en_cok
	while not bitti and bakilan < son:
		if bakilan < _butce:
			_ilerle()
		else:
			_yarida_kes()
	return bitti


## Tek seferde, sonuna dek.
func sec(tur: RefCounted, en_derin: int, tohum: int) -> int:
	baslat(tur, en_derin, tohum)
	while not adim(SONSUZ):
		pass
	return secilen


## Başka iş parçacığından çağrılır: süren arama hemen biter.
func dur() -> void:
	_butce = 0  # gdmutant: ignore[numeric] eksi de durdurur


## Yarım derinlikte de ilk bakılan önceki derinliğin en iyisidir: bulunan ondan kötü değildir.
func _yarida_kes() -> void:
	secilen = _yigin[0].bulunan
	bitti = true


## Tek iş: ya biten katı kapatır ya sıradaki hamleye bakar.
func _ilerle() -> void:
	var ust: Dugum = _yigin[-1]
	if ust.yer == ust.hamleler.size() or ust.alfa >= ust.beta:
		_yigin.pop_back()
		if _yigin.is_empty():
			_derinlik_bitti(ust)
		else:
			_yaz(_yigin[-1], ust.en_iyi)
		return
	var sonra: RefCounted = _bak(ust.tur, ust.hamleler[ust.yer])
	ust.yer += 1
	var kalan: int = ust.kalan - 1
	if kalan == 0 or _kazanan(sonra) != SURUYOR:
		_yaz(ust, _sonuc(sonra, kalan))
		return
	var alt: Dugum = Dugum.new(sonra, kalan, _sira(sonra) == _ben)
	alt.alfa = ust.alfa
	alt.beta = ust.beta
	alt.hamleler = _sirali(alt)
	_yigin.append(alt)


## Son bakılan hamlenin sonucu, onu oynayan kata.
func _yaz(kat: Dugum, sonuc: int) -> void:
	var hamle: int = kat.hamleler[kat.yer - 1]
	if kat.benim:
		if sonuc > kat.en_iyi:
			kat.bulunan = hamle
		kat.en_iyi = maxi(kat.en_iyi, sonuc)
		kat.alfa = maxi(kat.alfa, sonuc)
	else:
		kat.en_iyi = mini(kat.en_iyi, sonuc)
		kat.beta = mini(kat.beta, sonuc)
	if kat.alfa >= kat.beta:
		_kesen[kat.kalan] = hamle


func _derinlik_bitti(kok: Dugum) -> void:
	secilen = kok.bulunan
	derinlik = kok.kalan
	bitti = kok.en_iyi >= KAZANC or derinlik == _en_derin
	var yeni: Dugum = Dugum.new(kok.tur, derinlik + 1, true)
	yeni.hamleler = kok.hamleler
	yeni.bulunan = secilen
	_one_al(yeni.hamleler, secilen)
	_yigin = [yeni]


func _bak(tur: RefCounted, hamle: int) -> RefCounted:
	bakilan += 1
	return _sonrasi(tur, hamle)


## İyi görünen önce bakılırsa budama erken başlar. Alttaki iki katta kazandırdığından pahalıdır.
func _sirali(kat: Dugum) -> PackedInt32Array:
	var hamleler: PackedInt32Array = _hamleler(kat.tur)
	if kat.kalan > 2:
		hamleler = _degere_gore(kat.tur, hamleler, kat.benim)
	elif hamleler.has(_kesen[kat.kalan]):
		_one_al(hamleler, _kesen[kat.kalan])
	return hamleler


func _degere_gore(tur: RefCounted, hamleler: PackedInt32Array, benim: bool) -> PackedInt32Array:
	var anahtarlar: PackedInt64Array = []
	for hamle: int in hamleler:
		var on_deger: int = _sonuc(_bak(tur, hamle), 0)  # gdmutant: ignore[numeric] hepsinde aynı
		anahtarlar.append((-on_deger if benim else on_deger) * SIRA_YERI + hamle)
	anahtarlar.sort()
	var sonuc: PackedInt32Array = []
	for anahtar: int in anahtarlar:
		sonuc.append(anahtar & (SIRA_YERI - 1))
	return sonuc


## Yakın kazanç uzaktan iyi, uzak kayıp yakından iyidir; beraberlik ikisinin arasında.
func _sonuc(tur: RefCounted, kalan: int) -> int:
	match _kazanan(tur):
		SURUYOR:
			return _deger(tur, _ben)
		BERABERE:
			return 0
		_ben:
			return KAZANC + kalan
	return -KAZANC - kalan


static func _karistir(hamleler: PackedInt32Array, tohum: int) -> PackedInt32Array:
	var zar: RandomNumberGenerator = RandomNumberGenerator.new()
	zar.seed = tohum
	for yer: int in hamleler.size():
		var oteki: int = zar.randi_range(0, yer)
		var tutulan: int = hamleler[yer]
		hamleler[yer] = hamleler[oteki]
		hamleler[oteki] = tutulan
	return hamleler


static func _one_al(hamleler: PackedInt32Array, hamle: int) -> void:
	hamleler.remove_at(hamleler.find(hamle))
	hamleler.insert(0, hamle)
