class_name Titretici
extends RefCounted
## Hafif titreşim. Ayar ya da `oyun.toml`daki titreşim parçası kapalıyken ve titreşimi olmayan
## cihazda sessizce geçilir.

## Test buradan dinler.
static var yapan: Callable = parcadan()


static func parcadan() -> Callable:
	var parca: GDScript = Parcalar.yukle("titresim")
	return Callable(parca, "vur") if parca != null else Callable()


## `guc` 0-1. Dokunuş için 6-15 ms, vuruş için 20-40 ms yeter.
static func vur(sure_ms: int, guc: float = 0.4) -> void:
	if Ayarlar.gecerli.titresim and yapan.is_valid():
		yapan.call(sure_ms, guc)
