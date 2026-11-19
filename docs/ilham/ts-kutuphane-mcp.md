# İlham: TS kütüphanesi ve MCP sunucusu yığını (2026-11-19)

`yigin/ts-kutuphane` (ve `mcp` profili) yazılmadan önce yapılan araştırma. Sürümler `npm view` ile, depo
bilgileri GitHub API ile 2026-11-19'da alındı. K27: lisanssız ya da NC lisanslı kaynaktan yalnız fikir alınır;
kod kopyalanmadı.

## Resmî MCP TypeScript SDK

- Depo: <https://github.com/modelcontextprotocol/typescript-sdk>. README: v2 (`@modelcontextprotocol/server`,
  `@modelcontextprotocol/client`) kararlı hattır ve 2026-07-28 belirtimini uygular; v1
  (`@modelcontextprotocol/sdk`, `v1.x` dalı) yalnız hata/güvenlik düzeltmesi alır.
- npm (2026-11-19): `@modelcontextprotocol/server` 2.4.0, `/client` 2.4.0, `/node` 2.1.2, `/sdk` (v1) 1.32.2,
  `@modelcontextprotocol/inspector` 2.16.0.
- v2 API'si: `McpServer.registerTool(ad, {title, description, inputSchema, outputSchema, annotations}, cb)`,
  `registerResource`, `InMemoryTransport.createLinkedPair()` (test), `StdioServerTransport`
  (`@modelcontextprotocol/server/stdio`), durumsuz HTTP için `createMcpHandler(fabrika)`; Node köprüsü
  `toNodeHandler` (`@modelcontextprotocol/node`). Şemalar Standard Schema; zod 4 (`z.object`) kullanılır,
  ham şekil (`{ a: z.number() }`) v2'de `@deprecated`. `createMcpHandler` Host/Origin denetimi yapmaz:
  `hostHeaderValidationResponse` ve `originValidationResponse` önüne konur (şablonda böyle).
- Lisans: MIT'ten Apache-2.0'a geçiş sürüyor (v2 npm paketleri Apache-2.0; GitHub "NOASSERTION").
  <https://github.com/modelcontextprotocol/typescript-sdk/blob/main/LICENSE>
- Inspector: <https://github.com/modelcontextprotocol/inspector>; etkileşimsiz kullanım
  `npx @modelcontextprotocol/inspector --cli node dist/x.js --method tools/list`
  (<https://github.com/modelcontextprotocol/inspector/blob/main/clients/cli/README.md>). Sırları işletim
  sistemi anahtarlığında, yoksa şifresiz bir JSON dosyasında tutar (RISKS.md'ye yazıldı).

## Güvenlik kaynakları

- Security Best Practices: <https://modelcontextprotocol.io/docs/tutorials/security/security_best_practices>
  (confused deputy, token passthrough yasağı, SSRF, yerel sunucu: stdio tercih edilir ya da HTTP'de yetki).
- Tools: <https://modelcontextprotocol.io/specification/2026-07-28/server/tools> (sunucu girdiyi doğrular,
  erişim denetimi ve hız sınırı uygular; `outputSchema` varsa uyan `structuredContent` döner ve JSON'u metin
  olarak da verir; istemciler güvenilmeyen sunucunun `annotations`'ına güvenmez; araç adı `[A-Za-z0-9_.-]{1,128}`).
- Araç zehirleme (tool poisoning): <https://owasp.org/www-community/attacks/MCP%5FTool%5FPoisoning>.

## Kütüphane derleme ve yayın araçları

- tsup README'si bakımın bittiğini ve tsdown'a geçişi söylüyor: <https://github.com/egoist/tsup>.
- tsdown 0.23.7 (0.x), publint/attw tümleşik: <https://github.com/rolldown/tsdown/blob/main/docs/options/lint.md>.
- publint 0.3.25, @arethetypeswrong/cli 0.18.5, @changesets/cli 3.0.3, typescript 7.0.2 (Go; şablon 6'da kalır).
- npm trusted publishing: <https://docs.npmjs.com/trusted-publishers> (npm CLI ≥ 11.5.1, Node ≥ 22.14,
  `id-token: write`, GitHub Actions ve GitLab'da provenance kendiliğinden; yalnız barındırılan koşucular).

## İncelenen şablonlar

| Depo | Yıldız | Son push | Lisans | Aldığımız fikir |
|---|---|---|---|---|
| [antfu/starter-ts](https://github.com/antfu/starter-ts) | 931 | 2026-11-17 | MIT | Yalnız ESM, `exports` + `./package.json`, `files: ["dist"]`, `sideEffects: false`, CI'da publint ve knip |
| [unjs/template](https://github.com/unjs/template) | 177 | 2026-11-17 | MIT | vitest + v8 kapsama, `tsc --noEmit` tip adımı ayrı |
| [ryansonshine/typescript-npm-package-template](https://github.com/ryansonshine/typescript-npm-package-template) | 302 | 2026-01-22 | MIT | Yalnız başvuru (jest, semantic-release: elle yayın ilkesine ters, seçilmedi) |
| [egoist/ts-lib-starter](https://github.com/egoist/ts-lib-starter) | 370 | 2023-04-04 | MIT | Eski (tsup); kullanılmadı |
| [modelcontextprotocol/servers `src/everything`](https://github.com/modelcontextprotocol/servers/tree/main/src/everything) | 92 100 | 2026-11-18 | NOASSERTION (MIT→Apache geçişi) | Tek ikili, birden çok taşıma (stdio / Streamable HTTP); düz `tsc` + vitest; doğrulama zinciri tek betik |
| [cloudflare/ai `demos/remote-mcp-authless`](https://github.com/cloudflare/ai/tree/main/demos/remote-mcp-authless) | 1 220 | 2026-10-27 | MIT | `createServer()` fabrikası (istek başına yeni örnek, durumsuz) |
| [modelcontextprotocol/example-remote-server](https://github.com/modelcontextprotocol/example-remote-server) | 85 | 2026-10-27 | MIT | Uzak HTTP'de yetki gerektiği (şablonda HTTP yalnız yerel, RISKS.md) |
| [punkpeye/fastmcp](https://github.com/punkpeye/fastmcp) | 3 290 | 2026-11-18 | MIT | Çatı; ADR 0004'te seçenek olarak değerlendirildi, seçilmedi |
| [modelcontextprotocol/create-typescript-server](https://github.com/modelcontextprotocol/create-typescript-server) | 172 | 2024-11-25 (arşiv) | MIT | Arşivli; kullanılmadı |
| alexanderop/mcp-server-starter-ts | 31 | 2026-02-18 | **lisans yok** | K27: kod alınmadı; yalnız "MCP sunucusu için starter" fikri teyidi |

Bizim katkımız (şablonlarda görülmeyen): `tools/list` çıktısının anlık görüntü testiyle sabitlenmesi
(açıklama/şema değişikliği PR'da fark olarak görünür; araç zehirlemeye karşı), her araçta `readOnlyHint`/
`destructiveHint` zorunluluğunun testte denetlenmesi, MCP adaptörünün dependency-cruiser ile genel API'den
yalıtılması, kilit dosyasının `package.json` ile eşliğinin kabul testinde denetlenmesi.

## Seçimler (ayrıntı: ürünün `docs/adr/0002`-`0004`)

- Tek yığın + profil: `ts-kutuphane` ve `profiller: [mcp]` (MCP sunucusu da bir npm paketidir: `bin` +
  `./mcp` alt yolu). İki ayrı yığın ortak dosyaların hepsini kopyalardı.
- Derleme: düz `tsc` (yalnız ESM, NodeNext). tsdown ikili çıktı gerekirse ilk seçenek.
- Doğrulama: `publint --strict` + `attw --pack . --profile esm-only`, her `npm run kontrol`'de.
- Sürüm: `npm version` + elle CHANGELOG; changesets ekip büyürse. Yayın yalnız elle (`workflow_dispatch`),
  npm trusted publishing (OIDC), provenance kendiliğinden.
