class_name WebCekirdegi
extends RefCounted
## Eşlik testinin Godot çekirdeğinden istediği yüz. Oyun kendi kuralını küçük bir sınıfla sarar.
## Değerler JSON'a girebilen türdendir: sayı, metin, dizi, sözlük. Vector2i yerine [x, y] verilir.


## Sıradaki geçerli hamleler, webdeki sırayla.
func hamleler() -> Array:
	return []


## Hamleyi oynar; kayıttan geldiği için sayıları ondalıklıdır. Geçersizse false.
func oyna(_hamle: Variant) -> bool:
	return false


func bitti() -> bool:
	return true


## Turun karşılaştırılan durumu: tahta, sıra, puan. Webdeki `ozet()` ile aynı adlar.
func ozet() -> Dictionary:
	return {}
