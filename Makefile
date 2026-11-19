# Kök kapılar. Tek komut: `make kontrol` (ortak betik testleri + betikler/kombinasyonlar/*.yml).
# Kombinasyon dosyası = yigin + seviye + copier cevapları; yeni kombinasyon eklemek tek dosyadır
# (kök ci.yml matrisi de bu dizinden okur). Üretimler sırayla koşar (RAM). Her üretimde: make
# kontrol, kapı kırma (eklentiler dahil), copier update ve eski-cevap denemesi.
URET := betikler/uret-ve-dene.sh
KOMBINASYONLAR := $(sort $(wildcard betikler/kombinasyonlar/*.yml))
# e2e: bu kombinasyonlar (varsa) üründe Playwright e2e koşar.
E2E_KOMBINASYONLARI := $(wildcard betikler/kombinasyonlar/vite-react-urun.yml betikler/kombinasyonlar/astro-site-urun.yml)

.PHONY: kontrol ortak-test uret e2e kombinasyonlar
kontrol: ortak-test
	@set -e; for k in $(KOMBINASYONLAR); do \
	  y=$$(sed -n 's/^yigin: *//p' $$k | head -n1); s=$$(sed -n 's/^seviye: *//p' $$k | head -n1); \
	  bash $(URET) $$y $$s --veri-dosyasi $$k; \
	done

# Kombinasyon adlarını yazdırır (CI matrisi için).
kombinasyonlar:
	@for k in $(KOMBINASYONLAR); do basename $$k .yml; done

ortak-test:
	node --test 'ortak/betikler/*.test.mjs'
	python3 -m unittest discover -s ortak/betikler -p 'test_*.py'
	python3 ortak/betikler/kapi_ek.py kalinti

# Kullanım: make uret YIGIN=vite-react SEVIYE=urun HEDEF=/tmp/urunum [EK="--ad benim-urunum"]
uret:
	@test -n "$(YIGIN)" -a -n "$(SEVIYE)" -a -n "$(HEDEF)" || { echo "kullanım: make uret YIGIN=... SEVIYE=... HEDEF=..."; exit 2; }
	bash $(URET) $(YIGIN) $(SEVIYE) $(HEDEF) --adim uret $(EK)

# Playwright e2e: vite-react ve astro-site urun kombinasyonları geçici dizinde üretilir, kurulur, e2e koşar.
e2e:
	@set -e; for k in $(E2E_KOMBINASYONLARI); do \
	  y=$$(sed -n 's/^yigin: *//p' $$k | head -n1); \
	  bash $(URET) $$y urun --veri-dosyasi $$k --adim uret,kur,e2e; \
	done
