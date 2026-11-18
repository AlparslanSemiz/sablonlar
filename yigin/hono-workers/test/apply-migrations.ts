import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";

// Her test dosyasından önce gerçek göç dosyaları yerel D1'e uygulanır (mock yok).
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
