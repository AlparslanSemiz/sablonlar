extends RefCounted
## Titreşim parçası; Android'de VIBRATE izni ister, izni `oyun.toml` açar.


static func vur(sure_ms: int, guc: float) -> void:
	Input.vibrate_handheld(sure_ms, guc)
