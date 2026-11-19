// Araç sözleşme testleri: gerçek istemci, bellek içi taşıma (ağ yok).
// tools/list çıktısı (ad, açıklama, şema, ipuçları) docs/mcp-araclar.json ile bayt bayt aynı olmalı:
// açıklama ya da şema değişikliği (araç zehirleme dahil) PR'da görünür farktır.
// Bilinçli değişiklikten sonra: `npm run mcp:sozlesme:yaz` ve farkı gözden geçirip commit et.
import { readFileSync, writeFileSync } from "node:fs";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { EN_UZUN_GIRDI } from "./araclar.js";
import { HAKKINDA_URI, SURUM, sunucuOlustur } from "./sunucu.js";

const SOZLESME = new URL("../../docs/mcp-araclar.json", import.meta.url);
let istemci: Client;

beforeEach(async () => {
  const [istemciUcu, sunucuUcu] = InMemoryTransport.createLinkedPair();
  await sunucuOlustur().connect(sunucuUcu);
  istemci = new Client({ name: "sozlesme-testi", version: "0" });
  await istemci.connect(istemciUcu);
});
afterEach(async () => {
  await istemci.close();
});

describe("tools/list sözleşmesi", () => {
  it("anlık görüntüyle aynı", async () => {
    const metin = `${JSON.stringify(await istemci.listTools(), null, 2)}\n`;
    if (process.env.SOZLESME_YAZ === "1") writeFileSync(SOZLESME, metin);
    expect(metin).toBe(readFileSync(SOZLESME, "utf8"));
  });

  it("her araç salt okunur ve yıkıcı değil olarak işaretli (yeni yazan araç bilinçli karar ister)", async () => {
    for (const arac of (await istemci.listTools()).tools) {
      expect(arac.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
      expect(arac.name).toMatch(/^[A-Za-z0-9_.-]{1,128}$/);
    }
  });
});

describe("slugla aracı", () => {
  it("geçerli girdide yapılı çıktı ve aynı JSON metni döner", async () => {
    const sonuc = await istemci.callTool({ name: "slugla", arguments: { metin: "Merhaba Dünya" } });
    expect(sonuc.isError).toBeFalsy();
    expect(sonuc.structuredContent).toEqual({ slug: "merhaba-dunya" });
    expect(sonuc.content).toEqual([{ type: "text", text: '{"slug":"merhaba-dunya"}' }]);
  });

  it("çekirdek hatası isError ile döner, istisna atmaz", async () => {
    const sonuc = await istemci.callTool({ name: "slugla", arguments: { metin: "?!" } });
    expect(sonuc.isError).toBe(true);
    expect(sonuc.content).toEqual([{ type: "text", text: "slug üretilemedi: bos-girdi" }]);
  });

  it("şemaya uymayan girdi reddedilir (eksik alan, yanlış tür, sınır aşımı)", async () => {
    for (const argumanlar of [
      {},
      { metin: 3 },
      { metin: "a", enUzun: 0 },
      { metin: "a".repeat(EN_UZUN_GIRDI + 1) },
    ]) {
      const sonuc = await istemci.callTool({ name: "slugla", arguments: argumanlar });
      expect(sonuc.isError, JSON.stringify(argumanlar)).toBe(true);
    }
  });
});

describe("kaynaklar", () => {
  it("hakkinda kaynağı adı ve sürümü verir; sürüm package.json ile aynı", async () => {
    const paket = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { version: string };
    expect(SURUM).toBe(paket.version);
    const kaynak = await istemci.readResource({ uri: HAKKINDA_URI });
    const ilk = kaynak.contents[0];
    expect(ilk && "text" in ilk ? JSON.parse(ilk.text) : null).toEqual({
      ad: expect.any(String),
      surum: SURUM,
    });
  });
});
