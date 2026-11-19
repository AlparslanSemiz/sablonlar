// İsteğe bağlı Streamable HTTP (durumsuz): her istek sunucuOlustur() ile yeni örnek alır.
// DNS rebinding'e karşı Host ve Origin yalnız izinli adlardan kabul edilir; kimlik doğrulama yoktur,
// bu yüzden yalnız yerel adrese bağlanır (http-sunucu.ts). Uzak yayın için önce yetki eklenir (RISKS.md).
import {
  createMcpHandler,
  hostHeaderValidationResponse,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { sunucuOlustur } from "./sunucu.js";

export const YEREL_ADLAR: readonly string[] = ["localhost", "127.0.0.1", "[::1]"];

export interface HttpIsleyici {
  fetch: (istek: Request) => Promise<Response>;
  close: () => Promise<void>;
}

export function httpIsleyici(izinliAdlar: readonly string[] = YEREL_ADLAR): HttpIsleyici {
  const mcp = createMcpHandler(() => sunucuOlustur());
  const adlar = [...izinliAdlar];
  return {
    fetch: async (istek) =>
      hostHeaderValidationResponse(istek, adlar) ??
      originValidationResponse(istek, adlar) ??
      mcp.fetch(istek),
    close: () => mcp.close(),
  };
}
