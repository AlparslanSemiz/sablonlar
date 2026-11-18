import { err, type Result } from "../../shared/result";
import {
  generateCode,
  type Link,
  type LinkError,
  type LinkStore,
  parseCustomCode,
  parseTargetUrl,
} from "./core";

// Bağımlılıklar düz nesne olarak gelir; test sahtesini, canlı adaptörü index.ts verir.
export type LinkDeps = {
  store: LinkStore;
  newId: () => string;
  randomBytes: (length: number) => Uint8Array;
  now: () => Date;
};

export type CreateLinkInput = { url: string; code?: string | undefined };

const MAX_UretimDenemesi = 3;

export async function createLink(
  deps: LinkDeps,
  input: CreateLinkInput,
): Promise<Result<Link, LinkError>> {
  const url = parseTargetUrl(input.url);
  if (!url.ok) return url;

  const taslak = { id: deps.newId(), url: url.value, createdAt: deps.now().toISOString() };

  if (input.code !== undefined) {
    const code = parseCustomCode(input.code);
    if (!code.ok) return code;
    return deps.store.insert({ ...taslak, code: code.value });
  }

  // Üretilen kod çakışırsa birkaç kez yeniden dene; tükenirse çağırana çakışma döner.
  for (let deneme = 0; deneme < MAX_UretimDenemesi; deneme++) {
    const sonuc = await deps.store.insert({ ...taslak, code: generateCode(deps.randomBytes(8)) });
    if (sonuc.ok) return sonuc;
  }
  return err("code_taken");
}

export function listLinks(deps: LinkDeps, limit: number): Promise<Link[]> {
  return deps.store.list(limit);
}
