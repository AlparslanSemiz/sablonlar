# İlham: godot-oyun yığını (2026-11-19)

Amaç: kişisel, küçük masaüstü oyunları için hafif Godot 4.7 yığını (statik tipli GDScript, başsız GUT, gdtoolkit kapıları,
Linux + Windows başsız dışa aktarım, itch.io butler). Stüdyo şablonu (plumkitegames/game-template) ayrıdır; burada kullanılmadı.

## 2026-12-26: 4.8 ve mobil öncelik

- **Godot 4.8**, resmî `SHA512-SUMS.txt` ile sabit ([sürüm](https://github.com/godotengine/godot/releases/tag/4.8-stable)). GUT 9.7.1 README'si 4.7 der; 4.8'de şablonun
  testleri geçti. GUT'un 4.8 dalı çıkınca yükseltilir.
- **Çalışan örnek:** Lonca `urunler/kapma`. Alınan genel parçalar: GUT ve şablon kurulumu, turları sayan robot, HTTPS telefon önizlemesi,
  varlık kaydı, `build/.gdignore`. Alınmayan (oyuna özgü): gün tablosu, denge eşiği, Playwright dokunuş senaryosu.
- **Hazır arandı** (`builtalready`): şablon kurucusu (yalnız CI imajları), ekran görüntüsü (editör MCP'leri ve eklentiler; bize iki komut yetiyor),
  robot oyuncu (`godot_rl_agents` eğitim ister, tur saymaz), yerel HTTPS (`http-server`, `miniserve` sertifikayı dışarıdan
  ister). Sertifika için [trustme](https://github.com/python-trio/trustme) (MIT/Apache-2.0) alındı, sunucu stdlib.
- **Bozma testi:** [gdmutant](https://github.com/kphutt/gdmutant) 0.1.13 (MIT), GUT koşucusuyla; kendi bozma betiğimiz yok.
- **Görüntüleyici** öntanımı `gl_compatibility` oldu: web yalnız onu çalıştırır, dört hedef aynı görüntüyü verir.
- **Android** APK'sı Gradle'sız, `--export-debug` ile çıkar; Play'in istediği AAB ve sürüm imzası ürünün mağaza işidir.

## Aday repolar

Yıldız ve son itme tarihi GitHub API'sinden (2026-11-19). Hepsi MIT; NC ya da lisanssız yok (K27: olsaydı yalnız fikir alınırdı).
Hiçbirinden kod kopyalanmadı; aşağıdaki "alınan" sütunu fikirdir.

| Repo | Yıldız | Son itme | Lisans | Alınan fikir |
|---|---|---|---|---|
| [abarichello/godot-ci](https://github.com/abarichello/godot-ci) | 1159 | 2026-10-20 | MIT | Sürüme sabit Godot + şablon kurulumu; şablonların `~/.local/share/godot/export_templates/<sürüm>.stable/` altına taşınması; `--headless --export-release "Windows Desktop"` ([iş akışı](https://raw.githubusercontent.com/abarichello/godot-ci/master/.github/workflows/godot-ci.yml)) |
| [bitwes/Gut](https://github.com/bitwes/Gut) | 2786 | 2026-08-18 | MIT (`addons/gut/LICENSE.md`; kökte LICENSE yok, API `null` der) | Etiket arşivi yalnız `addons/` içerir; sha256 sabit indirme, depoya gömmek yerine |
| [Scony/godot-gdscript-toolkit](https://github.com/Scony/godot-gdscript-toolkit) | 1626 | 2025-10-09 | MIT | `gdformat --check` sonra `gdlint` CI tarifi; `gdradon cc` ile karmaşıklık |
| [godot-gdunit-labs/gdUnit4](https://github.com/godot-gdunit-labs/gdUnit4) | 1309 | 2026-11-17 | MIT | Seçilmedi (GUT daha hafif, tek eklenti); JUnit raporu fikri |
| [firebelley/godot-export](https://github.com/firebelley/godot-export) | 655 | 2026-05-28 | MIT | Godot ve şablonları sürümle indir, her preset'i dışa aktar |
| [chickensoft-games/GodotEnv](https://github.com/chickensoft-games/GodotEnv) | 586 | 2026-11-17 | MIT | Eklenti manifestosu (eklenti + sabit ref) elle gömme yerine; Godot sürümü tek dosyada |
| [croconut/godot-tester](https://github.com/croconut/godot-tester) | 46 | 2026-04-11 | MIT | GUT'tan önce içe aktarma geçişi (`--import`) |
| [Maaack/Godot-Game-Template](https://github.com/Maaack/Godot-Game-Template) | 1743 | 2026-11-17 | MIT | Menü/ayar iskeleti: bilinçli olarak alınmadı (hafif yığın) |

## Kararlar ve kaynakları

- **GUT 9.7.1** (2026-07-10): README uyumluluk tablosu "9.7.1 (godot_4_7 branch) | 4.7.x"; 9.6.x 4.6 içindir.
  9.7.0 "Compatibility changes for Godot 4.7" (çiftler artık null yerine tip öntanımı döndürür).
  [sürüm](https://github.com/bitwes/Gut/releases/tag/v9.7.1), [9.7.0 notu](https://github.com/bitwes/Gut/releases/tag/v9.7.0).
  İndirme `https://github.com/bitwes/Gut/archive/refs/tags/v9.7.1.zip`, sha256
  `14969aa46adc84aa08cdd21b9f6d1a64addd92ae60b36f02d0521ed305aa4086` (yerelde yeniden hesaplandı), içerik `Gut-9.7.1/addons/gut/`.
- **GUT komut satırı**: `godot --headless -s --path . addons/gut/gut_cmdln.gd -gexit`, ayar `res://.gutconfig.json`;
  çıkış kodu tümü geçerse 0, yoksa 1 ([Command-Line.md](https://raw.githubusercontent.com/bitwes/Gut/godot_4_7/documentation/docs/Command-Line.md)).
  Temiz klonda önce `godot --headless --import` gerekir, yoksa sınıf önbelleği yoktur ([#629](https://github.com/bitwes/Gut/issues/629), [#491](https://github.com/bitwes/Gut/issues/491)).
- **Başsız ve sessiz**: `--headless` = `--display-driver headless --audio-driver Dummy`; yine de `--audio-driver Dummy` açıkça yazılır
  ([komut satırı](https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html)).
- **Dışa aktarım**: `--export-release <preset> <yol>`, yol proje dizinine görelidir, hedef dizin var olmalıdır
  ([exporting_projects](https://docs.godotengine.org/en/stable/tutorials/export/exporting_projects.html)). Platform adları
  `Linux` ve `Windows Desktop` ([linuxbsd export.cpp](https://raw.githubusercontent.com/godotengine/godot/4.7-stable/platform/linuxbsd/export/export.cpp),
  [windows export.cpp](https://raw.githubusercontent.com/godotengine/godot/4.7-stable/platform/windows/export/export.cpp)).
- **Sürüm tek kaynak**: Windows `application/file_version` ve `product_version` boşsa `application/config/version`a düşer
  ([EditorExportPlatformWindows](https://docs.godotengine.org/en/stable/classes/class_editorexportplatformwindows.html)).
  Bu yüzden sürüm yalnız `project.godot` içindedir; butler `--userversion` ve oyun içi etiket oradan okur.
- **Görüntüleyici**: `rendering/renderer/rendering_method` = `forward_plus` | `mobile` | `gl_compatibility`
  ([ProjectSettings](https://docs.godotengine.org/en/stable/classes/class_projectsettings.html)). Şablon Mobile/Forward+ arasında seçtirir.
- **gdtoolkit 4.5.0** (PyPI, MIT): `gdlintrc` YAML; `max-file-lines`, `function-arguments-number`, `max-line-length`.
  Fonksiyon uzunluğu, iç içe blok ve karmaşıklık kuralı yok ([linter](https://github.com/Scony/godot-gdscript-toolkit/blob/master/gdtoolkit/linter/__init__.py));
  bunlar `scripts/gd_olcum.py` ile (girinti tabanlı uzunluk/derinlik, `gdradon cc` ile döngüsel karmaşıklık) eşiklerden ölçülür.
  4.7 sözdizimi desteği README'de yazmıyor; şablonun kendi kodunda denendi.
- **butler** ([pushing](https://itch.io/docs/butler/pushing.html), [login](https://itch.io/docs/butler/login.html)):
  `butler push <dizin> kullanici/oyun:kanal --userversion X`; kanal adındaki `linux`/`windows` platformu etiketler;
  CI'da `BUTLER_API_KEY`. Yayın geri alınamaz: şablon komutu yalnız hazırlar, `--onayla` olmadan koşmaz.
- **Godot ikilisi**: 4.7.2 resmi `SHA512-SUMS.txt` ile sabit indirme (CI)
  ([sürüm](https://github.com/godotengine/godot/releases/tag/4.7.2-stable)).
