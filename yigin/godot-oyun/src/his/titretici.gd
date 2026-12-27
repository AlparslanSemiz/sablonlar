class_name Titretici
extends RefCounted
## Hafif titreşim. Ayar kapalıyken ve titreşimi olmayan cihazda sessizce geçilir. Android ön
## ayarında `permissions/vibrate` açık olmalıdır.

## Test buradan dinler.
static var yapan: Callable = Input.vibrate_handheld


## `guc` 0-1. Dokunuş için 6-15 ms, vuruş için 20-40 ms yeter.
static func vur(sure_ms: int, guc: float = 0.4) -> void:
	if Ayarlar.gecerli.titresim:
		yapan.call(sure_ms, guc)
