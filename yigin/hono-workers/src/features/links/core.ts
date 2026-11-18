import { codeFromBytes } from "../../shared/ids";
import { err, ok, type Result } from "../../shared/result";

// Saf kurallar + port. Framework, veritabanı ve çalışma ortamı bilgisi yok.

export type Link = {
  id: string;
  code: string;
  url: string;
  createdAt: string; // ISO 8601, UTC
};

export type LinkError = "invalid_url" | "invalid_code" | "code_taken";

// Port: onu kullanan taraf (çekirdek) tanımlar, d1-store.ts uygular.
export type LinkStore = {
  /** Kod başkasındaysa `code_taken` döner; kayıt eklenmez. */
  insert(link: Link): Promise<Result<Link, "code_taken">>;
  list(limit: number): Promise<Link[]>;
};

const MAX_URL_LENGTH = 2048;
const GENERATED_CODE_LENGTH = 7;
const CODE_PATTERN = /^[A-Za-z0-9_-]{3,32}$/;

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
