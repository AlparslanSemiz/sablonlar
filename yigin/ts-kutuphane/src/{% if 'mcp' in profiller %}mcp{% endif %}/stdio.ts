#!/usr/bin/env node
// stdio girişi (paketin `bin`'i). stdout yalnız MCP iletilerine aittir: log stderr'e yazılır.
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { sunucuOlustur } from "./sunucu.js";

await sunucuOlustur().connect(new StdioServerTransport());
