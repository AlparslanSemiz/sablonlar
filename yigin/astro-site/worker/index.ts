// Worker bağlama noktası (tek yer): istekleri yönlendirir, geri kalanını statik varlıklara verir.
// Saf mantık worker/core/ altındadır; burada yalnız bağlama ve G/Ç (ASSETS) vardır.
import { jsonYanit } from "./core/yanit";

export interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(istek: Request, env: Env): Promise<Response> {
    const yol = new URL(istek.url).pathname;
    if (yol === "/saglik") return jsonYanit(200, { durum: "tamam" });
    return env.ASSETS.fetch(istek);
  },
} satisfies ExportedHandler<Env>;
