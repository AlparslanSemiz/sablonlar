// HTTP taşıması: ağ açmadan, web standardı Request ile. Host/Origin denetimi DNS rebinding'e karşıdır.
import { afterEach, beforeEach, expect, it } from "vitest";
import { type HttpIsleyici, httpIsleyici } from "./http.js";

let isleyici: HttpIsleyici;
beforeEach(() => {
  isleyici = httpIsleyici();
});
afterEach(async () => {
  await isleyici.close();
});

function istek(host: string, govde: object, ek: Record<string, string> = {}): Request {
  return new Request(`http://${host}/mcp`, {
    method: "POST",
    headers: {
      host,
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...ek,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, ...govde }),
  });
}

it("izinli olmayan Host 403 ile reddedilir", async () => {
  const yanit = await isleyici.fetch(istek("kotu.example", { method: "tools/list", params: {} }));
  expect(yanit.status).toBe(403);
});

it("izinli olmayan Origin 403 ile reddedilir", async () => {
  const yanit = await isleyici.fetch(
    istek(
      "127.0.0.1:3333",
      { method: "tools/list", params: {} },
      { origin: "http://kotu.example" },
    ),
  );
  expect(yanit.status).toBe(403);
});

it("yerel istekte tools/list slugla aracını listeler", async () => {
  const yanit = await isleyici.fetch(istek("127.0.0.1:3333", { method: "tools/list", params: {} }));
  expect(yanit.status).toBe(200);
  expect(await yanit.text()).toContain('"name":"slugla"');
});
