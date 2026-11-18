import { err, ok, type Result } from "../../shared/result";
import {
  decodeCursor,
  fingerprintOf,
  generateCode,
  type IdempotencyRecord,
  idempotencyExpiry,
  type Link,
  type LinkError,
  type LinkStore,
  type Page,
  parseCustomCode,
  parseIdempotencyKey,
  parseTargetUrl,
  replayOf,
  toPage,
} from "./core";

// Bağımlılıklar düz nesne olarak gelir; test sahtesini, canlı adaptörü index.ts verir.
export type LinkDeps = {
  store: LinkStore;
  newId: () => string;
  randomBytes: (length: number) => Uint8Array;
  now: () => Date;
};

/** `key` ham başlık değeridir (doğrulama burada); `scope` isteğin yoludur. */
type IdempotencyInput = { scope: string; key: string };

export type CreateLinkInput = {
  url: string;
  code?: string | undefined;
  idempotency?: IdempotencyInput | undefined;
};

type InsertError = "code_taken" | "idempotency_conflict";

const MAX_UretimDenemesi = 3;

export async function createLink(
  deps: LinkDeps,
  input: CreateLinkInput,
): Promise<Result<Link, LinkError>> {
  const url = parseTargetUrl(input.url);
  if (!url.ok) return url;
  const code = input.code === undefined ? undefined : parseCustomCode(input.code);
  if (code !== undefined && !code.ok) return code;

  const anahtar = await openIdempotency(deps, input);
  if (!anahtar.ok) return anahtar;
  if (anahtar.value?.replay !== undefined) return anahtar.value.replay;

  const taslak = { id: deps.newId(), url: url.value, createdAt: deps.now().toISOString() };
  const record = anahtar.value?.record;
  if (code !== undefined) return insertLink(deps, { ...taslak, code: code.value }, record);

  // Üretilen kod çakışırsa birkaç kez yeniden dene; tükenirse çağırana çakışma döner.
  let sonuc: Result<Link, InsertError> = err("code_taken");
  for (let deneme = 0; deneme < MAX_UretimDenemesi; deneme++) {
    const kod = generateCode(deps.randomBytes(8));
    sonuc = await insertLink(deps, { ...taslak, code: kod }, record);
    if (sonuc.ok || sonuc.error !== "code_taken") return sonuc;
  }
  return sonuc;
}

type OpenedKey = { record: IdempotencyRecord; replay?: Result<Link, "idempotency_conflict"> };

// Başlık yoksa idempotency yok. Varsa: biçim doğrulanır, canlı kayıt aranır.
async function openIdempotency(
  deps: LinkDeps,
  input: CreateLinkInput,
): Promise<Result<OpenedKey | undefined, "invalid_idempotency_key">> {
  if (input.idempotency === undefined) return ok(undefined);
  const { scope } = input.idempotency;
  const key = parseIdempotencyKey(input.idempotency.key);
  if (!key.ok) return key;

  const fingerprint = await fingerprintOf(input.url, input.code);
  const now = deps.now();
  const record = { scope, key: key.value, fingerprint, expiresAt: idempotencyExpiry(now) };
  const kayitli = await deps.store.findIdempotency(scope, key.value, now.toISOString());
  return ok(
    kayitli === undefined ? { record } : { record, replay: replayOf(kayitli, fingerprint) },
  );
}

// Ekleme başarısızsa ve anahtar varsa: aynı anahtarla yarışı kaybetmiş olabiliriz. Anahtar artık
// canlıysa onun yanıtı geçerlidir (aynı gövde: ilk kayıt, farklı gövde: çakışma).
async function insertLink(
  deps: LinkDeps,
  link: Link,
  record: IdempotencyRecord | undefined,
): Promise<Result<Link, InsertError>> {
  const sonuc = await deps.store.insert(link, record);
  if (sonuc.ok || record === undefined) return sonuc;
  const kayitli = await deps.store.findIdempotency(
    record.scope,
    record.key,
    deps.now().toISOString(),
  );
  return kayitli === undefined ? sonuc : replayOf(kayitli, record.fingerprint);
}

export async function listLinks(
  deps: LinkDeps,
  limit: number,
  cursor?: string | undefined,
): Promise<Result<Page, "invalid_cursor">> {
  const after = cursor === undefined ? undefined : decodeCursor(cursor);
  if (after !== undefined && !after.ok) return after;
  const rows = await deps.store.list(limit + 1, after?.value);
  return ok(toPage(rows, limit));
}
