class_name MagazaArkasi
extends RefCounted
## Satın alma eklentisini saran parçanın tabanı; kendisi boştur. Parça
## `src/parcalar/satin_alma/satin_alma.gd` bunu genişletir.
## Hiçbir işlev beklemez: sonuç sonra sinyalle gelir.

## Mağaza ödemeyi onayladı. Teslim onaylanana dek aynı işlem yeniden gelebilir.
@warning_ignore("unused_signal")  # parça yayar, Gelir dinler
signal satin_alindi(urun_id: StringName, islem_id: String)


## Ödeme penceresi açılıyorsa `true`.
func satin_al(_urun_id: StringName) -> bool:
	return false


## Oyuncunun eski alımlarını yeniden bildirir.
func geri_yukle() -> void:
	pass


## Ürün verildi ve yazıldı: işlem mağazada kapatılabilir.
func teslim_edildi(_islem_id: String) -> void:
	pass
