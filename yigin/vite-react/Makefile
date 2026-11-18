# Betik adları npm ile aynıdır (kontrol lint tip sinir olu-kod uzunluk kopya test mutasyon); e2e ayrıdır.
.PHONY: kur kontrol lint lint-duzelt tip sinir olu-kod uzunluk kopya test mutasyon e2e
kur:
	npm ci --ignore-scripts
	npx lefthook install
kontrol lint tip sinir olu-kod uzunluk kopya test mutasyon e2e:
	npm run $@
lint-duzelt:
	npm run lint:duzelt
