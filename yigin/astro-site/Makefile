# Betik adları npm ile aynıdır (kontrol kapi lint tip sinir olu-kod uzunluk kopya test mutasyon); build ve e2e ayrıdır.
.PHONY: kur kontrol kapi lint lint-duzelt tip sinir olu-kod uzunluk kopya test mutasyon build e2e
kur:
	npm ci --ignore-scripts
	npx lefthook install
kontrol kapi lint tip sinir olu-kod uzunluk kopya test mutasyon build e2e:
	npm run $@
lint-duzelt:
	npm run lint:duzelt
