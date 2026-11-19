import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
import { describe, expect, it } from "vitest";
import * as sema from "./sema";

// Göç kapısı (ADR 0012): migrations/*.sql sırayla boş bir SQLite'a uygulanır, çıkan şema
// src/db/sema.ts ile karşılaştırılır. Göç dosyası yazmadan sema.ts değişirse (ya da tersi) kırmızı.
// Test veritabanı: node:sqlite, bellekte; her test kendi veritabanını kurar (paylaşılan durum yok).

const KOK = path.join(import.meta.dirname, "..", "..");
const ICSEL = /^(sqlite_|_cf_|d1_migrations$)/;

type Sutun = { ad: string; tip: string; bos: boolean; anahtar: boolean; varsayilan: boolean };
type Tablo = { sutunlar: Sutun[]; dizinler: string[]; tekil: string[]; dis: string[] };

function gocluVeritabani(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  const dizin = path.join(KOK, "migrations");
  for (const dosya of readdirSync(dizin)
    .filter((d) => d.endsWith(".sql"))
    .sort()) {
    db.exec(readFileSync(path.join(dizin, dosya), "utf8"));
  }
  return db;
}

function hepsi<T>(db: DatabaseSync, sorgu: string): T[] {
  return db.prepare(sorgu).all() as T[];
}

function dizinSutunlari(db: DatabaseSync, dizin: string): string {
  return hepsi<{ name: string }>(db, `PRAGMA index_info('${dizin}')`)
    .map((s) => s.name)
    .join(",");
}

function veritabanindan(db: DatabaseSync): Map<string, Tablo> {
  const tablolar = new Map<string, Tablo>();
  const adlar = hepsi<{ name: string }>(db, "SELECT name FROM sqlite_master WHERE type = 'table'");
  for (const { name } of adlar.filter((t) => !ICSEL.test(t.name))) {
    type Pragma = { name: string; type: string; notnull: number; pk: number; dflt_value: unknown };
    const sutunlar = hepsi<Pragma>(db, `PRAGMA table_info('${name}')`).map((s) => ({
      ad: s.name,
      tip: s.type.toUpperCase(),
      bos: s.notnull === 0 && s.pk === 0,
      anahtar: s.pk > 0,
      varsayilan: s.dflt_value !== null,
    }));
    type Dizin = { name: string; unique: number; origin: string };
    const dizinler = hepsi<Dizin>(db, `PRAGMA index_list('${name}')`);
    tablolar.set(name, {
      sutunlar,
      dizinler: dizinler
        .filter((d) => d.origin === "c")
        .map((d) => `${d.name}${d.unique ? " UNIQUE" : ""}(${dizinSutunlari(db, d.name)})`)
        .sort(),
      tekil: dizinler
        .filter((d) => d.origin === "u")
        .map((d) => dizinSutunlari(db, d.name))
        .sort(),
      dis: hepsi<{ from: string; table: string; to: string }>(
        db,
        `PRAGMA foreign_key_list('${name}')`,
      )
        .map((f) => `${f.from}->${f.table}.${f.to}`)
        .sort(),
    });
  }
  return tablolar;
}

// Dizin sütunları sql`${t.kolon} DESC` ifadesi de olabilir: ifadedeki sütun adları sırayla alınır.
function ifadeSutunlari(ifade: unknown): string[] {
  if (ifade !== null && typeof ifade === "object" && "name" in ifade) return [String(ifade.name)];
  if (ifade !== null && typeof ifade === "object" && "queryChunks" in ifade) {
    return (ifade.queryChunks as unknown[]).flatMap(ifadeSutunlari);
  }
  return [];
}

function semadan(tablo: SQLiteTable): [string, Tablo] {
  const c = getTableConfig(tablo);
  const bilesik = new Set(c.primaryKeys.flatMap((p) => p.columns.map((s) => s.name)));
  const sutunlar = c.columns.map((s) => {
    const anahtar = s.primary || bilesik.has(s.name);
    return {
      ad: s.name,
      tip: s.getSQLType().toUpperCase(),
      bos: !s.notNull && !anahtar,
      anahtar,
      varsayilan: s.hasDefault,
    };
  });
  const dizinler = c.indexes.map((d) => {
    const sutun = d.config.columns.flatMap(ifadeSutunlari).join(",");
    return `${d.config.name}${d.config.unique ? " UNIQUE" : ""}(${sutun})`;
  });
  const tekil = [
    ...c.columns.filter((s) => s.isUnique).map((s) => s.name),
    ...c.uniqueConstraints.map((u) => u.columns.map((s) => s.name).join(",")),
  ];
  const dis = c.foreignKeys.map((f) => {
    const r = f.reference();
    const hedef = getTableConfig(r.foreignTable).name;
    return r.columns.map((s, i) => `${s.name}->${hedef}.${r.foreignColumns[i]?.name}`).join(";");
  });
  return [c.name, { sutunlar, dizinler: dizinler.sort(), tekil: tekil.sort(), dis: dis.sort() }];
}

function semaTablolari(): Map<string, Tablo> {
  const tablolar = Object.values<unknown>(sema).filter((t): t is SQLiteTable => is(t, SQLiteTable));
  return new Map(tablolar.map(semadan));
}

describe("göç kapısı: src/db/sema.ts = migrations/*.sql", () => {
  it("iki taraf aynı tabloları tanımlar", () => {
    const db = [...veritabanindan(gocluVeritabani()).keys()].sort();
    expect([...semaTablolari().keys()].sort(), "GÖÇ KAPISI: tablo kümesi ayrıştı").toEqual(db);
  });

  it("her tablonun sütunları, dizinleri, tekillik ve dış anahtarları aynı", () => {
    const db = veritabanindan(gocluVeritabani());
    for (const [ad, beklenen] of semaTablolari()) {
      expect(db.get(ad), `GÖÇ KAPISI: ${ad} sema.ts ile göçler ayrıştı`).toEqual(beklenen);
    }
  });
});

describe("tohum verisi", () => {
  it("göçlü şemaya iki kez uygulanır (idempotent) ve satır ekler", () => {
    const db = gocluVeritabani();
    const tohum = readFileSync(path.join(KOK, "tohum", "tohum.sql"), "utf8");
    db.exec(tohum);
    db.exec(tohum);
    const { n } = db.prepare("SELECT COUNT(*) AS n FROM links").get() as { n: number };
    expect(n).toBeGreaterThan(0);
  });
});
