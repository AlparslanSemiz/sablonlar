# Sözlük

Kodda, testte ve belgede aynı ad kullanılır.

| Terim             | Anlam                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------- |
| Genel API         | `src/index.ts`'in dışa aktardığı adlar; semver sözleşmesi                               |
| Özellik (feature) | `src/features/<ad>/` altında kendi saf çekirdeği olan dikey dilim                       |
| Core              | `core.ts`: saf kurallar; ortam, G/Ç ve framework yok                                    |
| Slug              | URL'de kullanılabilir, küçük harfli, ASCII, tireyle ayrılmış metin (`slugla`)           |
| Paket doğrulama   | `npm run paket`: derleme, publint, are-the-types-wrong (attw)                           |
| Trusted publishing | npm'e uzun ömürlü token olmadan, CI'ın OIDC kimliğiyle yayın                           |
| Provenance        | Paketin hangi repo ve iş akışından üretildiğini gösteren imzalı köken kaydı             |
| MCP               | Model Context Protocol: araç ve kaynakları LLM istemcilerine açan protokol (`mcp` profili) |
| Araç (tool)       | MCP'de modelin çağırabildiği işlem; adı, açıklaması, girdi/çıktı şeması ve ipuçları var |
| Araç sözleşmesi   | `tools/list` çıktısının anlık görüntüsü (`docs/mcp-araclar.json`)                       |
| Seviye            | `prototip` ya da `urun`; hangi kapıların açık olduğunu belirler (ADR 0001)              |
