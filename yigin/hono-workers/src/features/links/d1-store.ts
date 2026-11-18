import { err, ok } from "../../shared/result";
import type { Link, LinkStore } from "./core";

type LinkRow = { id: string; code: string; url: string; created_at: string };

// Adaptör: SQL yalnız burada. Satır (LinkRow) dışarı sızmaz, düz Link döner.
export function createD1LinkStore(db: D1Database): LinkStore {
  return {
    async insert(link) {
      const sonuc = await db
        .prepare(
          "INSERT INTO links (id, code, url, created_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(code) DO NOTHING",
        )
        .bind(link.id, link.code, link.url, link.createdAt)
        .run();
      return sonuc.meta.changes === 0 ? err("code_taken") : ok(link);
    },

    async list(limit) {
      const { results } = await db
        .prepare(
          "SELECT id, code, url, created_at FROM links ORDER BY created_at DESC, id DESC LIMIT ?1",
        )
        .bind(limit)
        .all<LinkRow>();
      return results.map(toLink);
    },
  };
}

function toLink(row: LinkRow): Link {
  return { id: row.id, code: row.code, url: row.url, createdAt: row.created_at };
}
