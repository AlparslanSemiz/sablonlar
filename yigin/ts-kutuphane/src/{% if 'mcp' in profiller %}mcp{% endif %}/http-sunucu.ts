// Yerel HTTP girişi: `npm run mcp:http` (derlemeden sonra). Yalnız 127.0.0.1'e bağlanır.
import { createServer } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { httpIsleyici } from "./http.js";

const port = Number(process.env.MCP_PORT ?? "3333");
const isle = toNodeHandler(httpIsleyici());
createServer((istek, yanit) => {
  // IncomingMessage.method isteğe bağlı; SDK tipi exactOptionalPropertyTypes ile uyuşmaz (çalışma anında hep dolu).
  void isle(istek as Parameters<typeof isle>[0], yanit);
}).listen(port, "127.0.0.1", () => {
  process.stderr.write(`MCP HTTP: http://127.0.0.1:${port}/mcp\n`);
});
