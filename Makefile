# Kök kapılar. Tek komut: `make kontrol` (ortak betik testleri + 3 yığın x 2 seviye üretimi).
# Üretimler sırayla koşar (RAM). Her üretimde: make kontrol, kapı kırma, copier update denemesi.
URET := betikler/uret-ve-dene.sh
YIGINLAR := hono-workers python-cli vite-react
SEVIYELER := prototip urun

.PHONY: kontrol ortak-test uret e2e
kontrol: ortak-test
	@set -e; for y in $(YIGINLAR); do for s in $(SEVIYELER); do \
	  extra=""; \
	  if [ "$$s" = urun ] && [ "$$y" = hono-workers ]; then extra="--ad ornek-urun --ozellik kisayol"; fi; \
	  bash $(URET) $$y $$s $$extra; \
	done; done

ortak-test:
	node --test 'ortak/betikler/*.test.mjs'
	python3 -m unittest discover -s ortak/betikler -p 'test_*.py'

# Kullanım: make uret YIGIN=vite-react SEVIYE=urun HEDEF=/tmp/urunum [EK="--ad benim-urunum"]
uret:
	@test -n "$(YIGIN)" -a -n "$(SEVIYE)" -a -n "$(HEDEF)" || { echo "kullanım: make uret YIGIN=... SEVIYE=... HEDEF=..."; exit 2; }
	bash $(URET) $(YIGIN) $(SEVIYE) $(HEDEF) --adim uret $(EK)

# Playwright e2e: vite-react urun seviyesi geçici dizinde üretilir, kurulur ve e2e koşar.
e2e:
	bash $(URET) vite-react urun --adim uret,kur,e2e
