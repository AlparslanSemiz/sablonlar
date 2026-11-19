// Onaysız kayıtların süreli temizliği: saf mantık (sahte depo) ve gerçek D1 (workerd, yerel).
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import migrasyon from "../../migrations/0001_create_bekleme.sql?raw";
import wrangler from "../../wrangler.jsonc?raw";
import { type BeklemeDeposu, ONAY_SURESI_MS } from "./core";
import { d1Depo } from "./d1-depo";
import { temizle, temizlikCalistir } from "./temizlik";

const SIMDI = 10 * ONAY_SURESI_MS;

async function sema(db: D1Database): Promise<void> {
  await db.prepare("DROP TABLE IF EXISTS bekleme").run();
  for (const sorgu of migrasyon
    .replace(/^--.*$/gm, "")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s !== "")) {
    await db.prepare(sorgu).run();
  }
}

async function ekle(
  db: D1Database,
  eposta: string,
  durum: string,
  olusturma: number,
): Promise<void> {
  await db
    .prepare(
      "INSERT INTO bekleme (eposta, dil, durum, onay_belirteci, cikis_belirteci, olusturma) VALUES (?, 'tr', ?, ?, ?, ?)",
    )
    .bind(eposta, durum, `o-${eposta}`, `c-${eposta}`, olusturma)
    .run();
}

describe("D1 yapılandırması", () => {
  it("veritabanı AB jurisdiction'ında oluşturulur ve cron tanımlıdır", () => {
    expect(wrangler).toMatch(/"jurisdiction":\s*"eu"/);
    expect(wrangler).toMatch(/"crons":\s*\["[^"]+"\]/);
  });
});

describe("temizle (sahte depo)", () => {
  it("sınırı şimdi - ONAY_SURESI_MS olarak verir", async () => {
    let sinir = -1;
    const depo: BeklemeDeposu = {
      ekle: async () => true,
      onayla: async () => undefined,
      sil: async () => undefined,
      onaysizlariSil: async (s) => {
        sinir = s;
        return 3;
      },
    };
    const silinen = await temizle(depo, SIMDI);
    expect(sinir).toBe(SIMDI - ONAY_SURESI_MS);
    expect(silinen).toBe(3);
  });
});

describe("temizlikCalistir (D1)", () => {
  beforeEach(async () => {
    await sema(env.DB as D1Database);
  });

  it("süresi dolmuş ONAYSIZ kayıtları siler; yeni onaysız ve eski ONAYLI kayıtlara dokunmaz", async () => {
    const db = env.DB as D1Database;
    await ekle(db, "eski-onaysiz", "onay-bekliyor", SIMDI - ONAY_SURESI_MS - 1);
    await ekle(db, "yeni-onaysiz", "onay-bekliyor", SIMDI - ONAY_SURESI_MS + 1000);
    await ekle(db, "eski-onayli", "onayli", SIMDI - 5 * ONAY_SURESI_MS);
    expect(await temizlikCalistir(env, SIMDI)).toBe(1);
    const kalan = await db
      .prepare("SELECT eposta FROM bekleme ORDER BY eposta")
      .all<{ eposta: string }>();
    expect(kalan.results.map((r) => r.eposta)).toEqual(["eski-onayli", "yeni-onaysiz"]);
  });

  it("tam sınırdaki kayıt (süre dolmadı) silinmez", async () => {
    const db = env.DB as D1Database;
    await ekle(db, "sinirda", "onay-bekliyor", SIMDI - ONAY_SURESI_MS);
    expect(await d1Depo(db).onaysizlariSil(SIMDI - ONAY_SURESI_MS)).toBe(0);
  });

  it("D1 bağlaması yoksa hiçbir şey yapmaz", async () => {
    expect(await temizlikCalistir({ ...env, DB: undefined }, SIMDI)).toBe(0);
  });
});
