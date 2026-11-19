// Kenar testleri (worker/**/*.test.ts, workerd çalışma zamanında) için tür bildirimleri.
// `cloudflare:workers` içindeki `env`/`exports` türü Cloudflare.Env'dir; bu arayüz worker/env.ts'de
// Env ile genişletilir (tek kaynak). Eklenti türleri tsconfig `types` listesine eklenmeden de bulunsun diye:
/// <reference types="@cloudflare/vitest-plugin/types" />
