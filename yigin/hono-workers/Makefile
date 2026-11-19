# Betik adları npm ile aynıdır (kontrol kapi lint tip sinir olu-kod uzunluk kopya test mutasyon boyut);
# `make tipler` Worker tiplerini, `make openapi` docs/openapi.json'u yeniden üretir.
.PHONY: kur kontrol kapi lint lint-duzelt tip sinir olu-kod uzunluk kopya test mutasyon boyut tipler tipler-kontrol openapi
kur:
	npm ci --ignore-scripts
	npx lefthook install
kontrol kapi lint tip sinir olu-kod uzunluk kopya test mutasyon boyut tipler:
	npm run $@
tipler-kontrol:
	npm run tipler:kontrol
openapi:
	npm run openapi:yaz
lint-duzelt:
	npm run lint:duzelt
