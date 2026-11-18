import { codeFromBytes } from "../../shared/ids";
import { err, ok, type Result } from "../../shared/result";

// Saf kurallar + port. Framework, veritabanı ve çalışma ortamı bilgisi yok.

export type Link = {
  id: string;
  code: string;
  url: string;
  createdAt: string; // ISO 8601, UTC
};

export type LinkError =
  | "invalid_url"
  | "invalid_code"
  | "code_taken"
  | "invalid_cursor"
  | "invalid_idempotency_key"
  | "idempotency_conflict";

/** Sayfalama konumu: son görülen kaydın sıralama anahtarı (created_at, id). */
export type Cursor = { createdAt: string; id: string };

export type Page = { items: Link[]; nextCursor: string | null };

/** Bir POST'un anahtarı: `scope` yoldur, aynı anahtar başka yolda başka kayıttır. */
export type IdempotencyRecord = {
  scope: string;
  key: string;
  fingerprint: string;
  expiresAt: string; // ISO 8601, UTC
};

/** Anahtarın ilk isteğinde üretilen kayıt; yeniden gönderimde aynen döner. */
export type StoredIdempotency = IdempotencyRecord & { link: Link };

// Port: onu kullanan taraf (çekirdek) tanımlar, d1-store.ts uygular.
export type LinkStore = {
  /**
   * Kod başkasındaysa `code_taken` döner; kayıt eklenmez. `idempotency` verilmişse kayıt ve
   * anahtar tek işlemde yazılır; canlı bir anahtar varsa da kayıt eklenmez (`code_taken` döner,
   * çağıran `findIdempotency` ile ayırt eder).
   */
  insert(link: Link, idempotency?: IdempotencyRecord): Promise<Result<Link, "code_taken">>;
  /** En yeniden eskiye, `after`'dan sonraki en çok `limit` kayıt. */
  list(limit: number, after?: Cursor): Promise<Link[]>;
  /** Süresi dolmamış (`expiresAt` > `now`) anahtar kaydı; dolanlar yok sayılır. */
  findIdempotency(scope: string, key: string, now: string): Promise<StoredIdempotency | undefined>;
};

/** Anahtar kaydı bu süre canlı kalır; sonra aynı anahtar yeni istek sayılır. */
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

const MAX_URL_LENGTH = 2048;
const GENERATED_CODE_LENGTH = 7;
const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;
const CURSOR_PATTERN = /^[A-Za-z0-9_-]{1,512}$/;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?Z$/;
const IDEMPOTENCY_KEY_PATTERN = /^[!-~]{1,255}$/; // yazdırılabilir ASCII, boşluksuz
const MAX_CURSOR_ID_LENGTH = 64;

export function parseTargetUrl(raw: string): Result<string, "invalid_url"> {
  if (raw.length > MAX_URL_LENGTH) return err("invalid_url");
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return err("invalid_url");
  }
  const guvenliProtokol = url.protocol === "https:" || url.protocol === "http:";
  const kimlikBilgisiVar = url.username !== "" || url.password !== "";
  if (!guvenliProtokol || kimlikBilgisiVar) return err("invalid_url");
  return ok(url.toString());
}

export function parseCustomCode(raw: string): Result<string, "invalid_code"> {
  return CODE_PATTERN.test(raw) ? ok(raw) : err("invalid_code");
}

export function generateCode(randomBytes: Uint8Array): string {
  return codeFromBytes(randomBytes.slice(0, GENERATED_CODE_LENGTH));
}

// --- İmleçli sayfalama: imleç opak base64url(JSON [createdAt, id]) ---

export function encodeCursor(cursor: Cursor): string {
  const bytes = new TextEncoder().encode(JSON.stringify([cursor.createdAt, cursor.id]));
  const ikili = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return btoa(ikili).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function decodeCursor(raw: string): Result<Cursor, "invalid_cursor"> {
  if (!CURSOR_PATTERN.test(raw)) return err("invalid_cursor");
  try {
    const ikili = atob(raw.replaceAll("-", "+").replaceAll("_", "/"));
    const metin = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(
      Uint8Array.from(ikili, (ch) => ch.charCodeAt(0)),
    );
    return readCursor(JSON.parse(metin));
  } catch {
    return err("invalid_cursor");
  }
}

function readCursor(value: unknown): Result<Cursor, "invalid_cursor"> {
  if (!Array.isArray(value) || value.length !== 2) return err("invalid_cursor");
  const [createdAt, id] = value;
  const gecerli =
    typeof createdAt === "string" &&
    ISO_PATTERN.test(createdAt) &&
    typeof id === "string" &&
    id.length >= 1 &&
    id.length <= MAX_CURSOR_ID_LENGTH;
  return gecerli ? ok({ createdAt, id }) : err("invalid_cursor");
}

/** Store'dan `limit + 1` kayıt istenir; fazlası varsa sonraki sayfa için imleç üretilir. */
export function toPage(rows: Link[], limit: number): Page {
  const items = rows.slice(0, limit);
  const son = items.at(-1);
  const devamVar = rows.length > limit && son !== undefined;
  return {
    items,
    nextCursor: devamVar ? encodeCursor({ createdAt: son.createdAt, id: son.id }) : null,
  };
}

// --- Idempotency-Key ---

export function parseIdempotencyKey(raw: string): Result<string, "invalid_idempotency_key"> {
  return IDEMPOTENCY_KEY_PATTERN.test(raw) ? ok(raw) : err("invalid_idempotency_key");
}

/** İstek gövdesinin parmak izi: aynı anahtar farklı gövdeyle gelirse çakışma sayılır. */
export async function fingerprintOf(url: string, code: string | undefined): Promise<string> {
  const veri = new TextEncoder().encode(JSON.stringify([url, code ?? null]));
  const ozet = new Uint8Array(await crypto.subtle.digest("SHA-256", veri));
  return Array.from(ozet, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function idempotencyExpiry(now: Date): string {
  return new Date(now.getTime() + IDEMPOTENCY_TTL_MS).toISOString();
}

/** Kayıtlı anahtar: aynı gövdeyse ilk yanıt, farklıysa çakışma. */
export function replayOf(
  stored: StoredIdempotency,
  fingerprint: string,
): Result<Link, "idempotency_conflict"> {
  return stored.fingerprint === fingerprint ? ok(stored.link) : err("idempotency_conflict");
}
