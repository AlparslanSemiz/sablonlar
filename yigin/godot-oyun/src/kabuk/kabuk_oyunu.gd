class_name KabukOyunu
extends Control
## Oyunun kabuğa verdiği yüz. Oyunun ana sahnesi bunu genişletir; kurallar kabuğu bilmez.
## `baslat` ya da `surdur` çağrılana dek oyun tur açmaz. Kabuk oyunu ağacı durdurarak duraklatır.

## Durum değişen her hamleden sonra yayılır: kabuk turu yazar, oyun çökerse hamle gitmez.
## Art arda yayılabilir, kabuk birleştirir.
@warning_ignore("unused_signal")  # oyun yayar, kabuk dinler
signal hamle_bitti
## Tur sonuna gelince yayılır; `sonuc` (puan, yıldız) günün turuysa takvime yazılır. Günlük parçası
## kapalı oyun yaymayabilir.
@warning_ignore("unused_signal")  # oyun yayar, kabuk dinler
signal tur_bitti(sonuc: int)
signal yeni_tur_istendi

## Kabuk açılışta kendininkini verir. Kabuksuz koşuda (robot, görüntü) boştur: reklam, ürün yok.
var gelir: Gelir = Gelir.new(null, null, null)
var platform: Platform = Platform.new(null, null)


## Açılış görüntüsünün arkasında kare kare hazırlanır (çizim kalıpları, bölüm); bitince `true`.
## Bir çağrı birkaç ms sürmeli: görüntü en çok `LaunchCover.MAX_WAIT` bekler.
func prepare_launch() -> bool:
	return true


## Sıfırdan yeni tur.
func baslat() -> void:
	pass


## Günün turu: aynı tohum her telefonda aynı bölümü açar. Bölümün nasıl kurulduğu oyunun kuralıdır.
## Yalnız günlük parçası açıkken çağrılır.
func gunluk_baslat(_tohum: int) -> void:
	pass


## Oyunun kendi "yeni tur" düğmesi bunu çağırır, `baslat`ı değil: günün turundan sonra ne
## açılacağını kabuk bilir. Kabuksuz koşuda (robot, test) doğrudan başlar.
func yeni_tur_iste() -> void:
	if yeni_tur_istendi.has_connections():
		yeni_tur_istendi.emit()
	else:
		baslat()


## Yarım turun tam durumu (sayı, metin, dizi, sözlük; nesne olmaz). Tur yoksa ya da bittiyse boş.
func durum() -> Dictionary:
	return {}


## Kayıttaki durumdan sürdürür. Durum geçersizse hiçbir şey değiştirmez, `false` döner.
func surdur(_durum: Dictionary) -> bool:
	return false


## Duraklarken (`true`) basılı parmak bırakılmış sayılır; gerisi ağaçla birlikte durur.
func duraklat(_durakta: bool) -> void:
	pass


## Açılışta ve her değişiklikte; dil de değişmiş olabilir.
func ayar_degisti(_ayarlar: Ayarlar) -> void:
	pass


## Ayarlar > Teşekkürler ekranının başı, o anki dilde: başkasından alınan kural, çizim, yazı tipi ve
## lisansları. Motorun ve eklentilerin lisansını kabuk ekler.
func tesekkurler() -> String:
	return ""


## Turdan tura kalan bilgi (rekor, açılan bölüm).
func ilerleme() -> Dictionary:
	return {}


func ilerleme_yukle(_ilerleme: Dictionary) -> void:
	pass


## `durum` ya da `ilerleme` biçimi değişince artırılır ve `goc`a adımı yazılır.
func kayit_surumu() -> int:
	return 1


## `eski` sürüm kaydı bir sonrakine çevirir (`veri["tur"]`, `veri["ilerleme"]`). Boş dönerse kayıt
## okunamamış sayılır.
func goc(_eski: int, veri: Dictionary) -> Dictionary:
	return veri
