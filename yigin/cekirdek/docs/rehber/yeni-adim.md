# Yeni adim eklemek

Adim, urunun bir is basamagidir (kapi degil). Katalog tek kaynaktir; README tablosu ondan uretilir.

1. `kayit/adimlar.toml` dosyasina bir `[[adim]]` blogu ekle. Alanlarin hepsi zorunludur:

<!-- [[[cog
import cog
from betikler import belge
cog.outl(belge.alan_listesi())
]]] -->
- `ad`
- `amac`
- `girdi`
- `cikti`
- `bagimli`
- `test`
- `belge`
- `kalite_olcusu`
<!-- [[[end]]] -->

2. Once testi yaz (`test` alani var olan bir dosyayi ya da `dosya::islev` gosterir), sonra kodu.
3. `bagimli` yalniz katalogdaki adlari icerir; dongu olmaz.
4. `python betikler/gorev.py katalog` katalogu dogrular; `python betikler/gorev.py adim <ad>` satiri ve son iz kayitlarini gosterir.
5. `python betikler/gorev.py belge` README tablolarini yeniler; `belge-kontrol` bayatsa kirmizidir (`kontrol` icinde kosar).
6. Yeni gorev adi (gorev.py hedefi) eklediysen `ACIKLAMA` sozlugune de yaz; sablon deposunda `ortak/adlar.toml`'a da girer.
