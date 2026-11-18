import { err, ok } from "../../shared/result";
import type { Cursor, IdempotencyRecord, Link, LinkStore, StoredIdempotency } from "./core";

type LinkRow = { id: string; code: string; url: string; created_at: string };
type IdempotencyRow = LinkRow & {
  scope: string;
  idempotency_key: string;
  fingerprint: string;
  expires_at: string;
};

const LINK_COLUMNS = "id, code, url, created_at";

const INSERT_PLAIN = `INSERT INTO links (${LINK_COLUMNS}) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(code) DO NOTHING`;

// Canlı anahtar varsa kayıt eklenmez (changes = 0); kod çakışırsa da eklenmez.
const INSERT_UNLESS_KEY_LIVE = `INSERT INTO links (${LINK_COLUMNS})
  SELECT ?1, ?2, ?3, ?4
  WHERE NOT EXISTS (
    SELECT 1 FROM idempotency_keys WHERE scope = ?5 AND idempotency_key = ?6 AND expires_at > ?4
  )
  ON CONFLICT(code) DO NOTHING`;

const DELETE_EXPIRED_KEY =
  "DELETE FROM idempotency_keys WHERE scope = ?1 AND idempotency_key = ?2 AND expires_at <= ?3";

// Anahtar yalnız kayıt gerçekten eklendiyse yazılır.
const INSERT_KEY = `INSERT INTO idempotency_keys
  (scope, idempotency_key, fingerprint, link_id, created_at, expires_at)
  SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM links WHERE id = ?4)`;

const LIST_FIRST = `SELECT ${LINK_COLUMNS} FROM links ORDER BY created_at DESC, id DESC LIMIT ?1`;

const LIST_AFTER = `SELECT ${LINK_COLUMNS} FROM links
  WHERE created_at < ?2 OR (created_at = ?2 AND id < ?3)
  ORDER BY created_at DESC, id DESC LIMIT ?1`;

const FIND_KEY = `SELECT k.scope, k.idempotency_key, k.fingerprint, k.expires_at,
    l.id, l.code, l.url, l.created_at
  FROM idempotency_keys k JOIN links l ON l.id = k.link_id
  WHERE k.scope = ?1 AND k.idempotency_key = ?2 AND k.expires_at > ?3`;

// Adaptör: SQL yalnız burada. Satır (LinkRow) dışarı sızmaz, düz Link döner.
export function createD1LinkStore(db: D1Database): LinkStore {
  return {
    async insert(link, idempotency) {
      const changes =
        idempotency === undefined
          ? await insertPlain(db, link)
          : await insertWithKey(db, link, idempotency);
      return changes === 0 ? err("code_taken") : ok(link);
    },

    async list(limit, after) {
      const { results } = await listStatement(db, limit, after).all<LinkRow>();
      return results.map(toLink);
    },

    async findIdempotency(scope, key, now) {
      const row = await db.prepare(FIND_KEY).bind(scope, key, now).first<IdempotencyRow>();
      return row === null ? undefined : toStored(row);
    },
  };
}

async function insertPlain(db: D1Database, link: Link): Promise<number> {
  const sonuc = await db
    .prepare(INSERT_PLAIN)
    .bind(link.id, link.code, link.url, link.createdAt)
    .run();
  return sonuc.meta.changes;
}

// Üç ifade tek batch'te (tek işlem): süresi dolmuş aynı anahtar silinir, kayıt eklenir, anahtar
// yazılır. D1 batch'i hepsi ya da hiçbiri çalışır; yarım anahtar kalmaz.
async function insertWithKey(db: D1Database, link: Link, k: IdempotencyRecord): Promise<number> {
  const [, kayit] = await db.batch([
    db.prepare(DELETE_EXPIRED_KEY).bind(k.scope, k.key, link.createdAt),
    db
      .prepare(INSERT_UNLESS_KEY_LIVE)
      .bind(link.id, link.code, link.url, link.createdAt, k.scope, k.key),
    db
      .prepare(INSERT_KEY)
      .bind(k.scope, k.key, k.fingerprint, link.id, link.createdAt, k.expiresAt),
  ]);
  return kayit?.meta.changes ?? 0;
}

function listStatement(db: D1Database, limit: number, after: Cursor | undefined) {
  if (after === undefined) return db.prepare(LIST_FIRST).bind(limit);
  return db.prepare(LIST_AFTER).bind(limit, after.createdAt, after.id);
}

function toLink(row: LinkRow): Link {
  return { id: row.id, code: row.code, url: row.url, createdAt: row.created_at };
}

function toStored(row: IdempotencyRow): StoredIdempotency {
  return {
    scope: row.scope,
    key: row.idempotency_key,
    fingerprint: row.fingerprint,
    expiresAt: row.expires_at,
    link: toLink(row),
  };
}
