import { describe, expect, it } from "vitest";
import belge from "../docs/openapi.json";
import app from "./index";

// Sözleşme anlık görüntüsü (workerd'de koşar): docs/openapi.json, çalışan uygulamanın /openapi.json
// çıktısıyla birebir aynı olmalı. Sözleşme bilerek değiştiyse `npm run openapi:yaz` ile yenile ve
// farkı PR'da gözden geçir; PR'da oasdiff kırıcı değişikliği ayrıca denetler (node-kontrol.yml).
const YENILE = "docs/openapi.json eski: sözleşme değişti, `npm run openapi:yaz` ile yeniden yaz";

const sirali = (deger: unknown): unknown => {
  if (Array.isArray(deger)) return deger.map(sirali);
  if (deger === null || typeof deger !== "object") return deger;
  const nesne = deger as Record<string, unknown>;
  return Object.fromEntries(
    Object.keys(nesne)
      .sort()
      .map((anahtar) => [anahtar, sirali(nesne[anahtar])]),
  );
};

async function canliBelge(): Promise<unknown> {
  const yanit = await app.request("/openapi.json", {}, { ENVIRONMENT: "test", LOG_LEVEL: "error" });
  expect(yanit.status).toBe(200);
  return yanit.json();
}

describe("OpenAPI anlık görüntüsü", () => {
  it("docs/openapi.json çalışan uygulamanın belgesiyle derin eşit", async () => {
    expect(belge, YENILE).toEqual(await canliBelge());
  });

  it("dosyadaki anahtar sırası sıralıdır (okunur diff)", () => {
    expect(JSON.stringify(belge), "anahtarlar sıralı değil: `npm run openapi:yaz`").toBe(
      JSON.stringify(sirali(belge)),
    );
  });

  it("sözleşmenin yolları anlık görüntüde var", () => {
    expect(Object.keys(belge.paths)).toContain("/v1/links");
  });
});
