class_name OgretmeAdimlari
extends RefCounted
## Oyunun ilk turunda öğretilenler, sırayla. `ipucu`: elin gösterdiği yer (`ana.gd` `_ipucu_yolu`),
## `olay`: adımı geçiren şey (`_ogretme.oldu`). `test_ogretme.gd` adımları yalnız eli izleyip geçer.

const ADIMLAR: Array[Dictionary] = [
	{"ipucu": &"bir_grup", "olay": &"patladi"},
	{"ipucu": &"en_buyuk_grup", "olay": &"patladi"},
]
