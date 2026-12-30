extends GutTest

var _sira: KayitSirasi


func before_each() -> void:
	_sira = KayitSirasi.new()


func test_bildirim_yoksa_kaydedilmez() -> void:
	assert_false(_sira.sira_geldi(9.0))


func test_ilk_hamle_hemen_kaydedilir() -> void:
	_sira.bildir()
	assert_true(_sira.sira_geldi(0.0))


func test_art_arda_hamleler_ceyrek_saniyede_bir_kayitta_birlesir() -> void:
	_sira.yazildi()
	_sira.bildir()
	_sira.bildir()
	assert_false(_sira.sira_geldi(0.125))
	assert_true(_sira.sira_geldi(0.125), "tam çeyrek saniye")
	_sira.yazildi()
	assert_false(_sira.sira_geldi(9.0), "iki bildirim tek kayıt")


func test_kayitlar_arasindaki_sure_her_kayitta_yeniden_sayilir() -> void:
	assert_false(_sira.sira_geldi(9.0))
	_sira.yazildi()
	_sira.bildir()
	assert_false(_sira.sira_geldi(0.245))
