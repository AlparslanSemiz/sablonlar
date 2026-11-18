import type { Env } from "../env";

type Seviye = Env["LOG_LEVEL"];
const SIRA: Record<Seviye, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// Alanlar bilerek dar tutulur: istek kimliği, yöntem, yol, durum, süre. IP, kullanıcı ajanı,
// sorgu dizgisi, gövde ve kullanıcı kimliği loglanmaz (kişisel veri yok).
type LogAlanlari = Record<string, string | number | boolean | undefined>;

export type Logger = {
  debug(msg: string, alanlar?: LogAlanlari): void;
  info(msg: string, alanlar?: LogAlanlari): void;
  warn(msg: string, alanlar?: LogAlanlari): void;
  error(msg: string, alanlar?: LogAlanlari): void;
};

export function createLogger(requestId: string, esik: Seviye): Logger {
  const yaz = (seviye: Seviye, msg: string, alanlar?: LogAlanlari) => {
    if (SIRA[seviye] < SIRA[esik]) return;
    console.log(JSON.stringify({ level: seviye, msg, requestId, ...alanlar }));
  };
  return {
    debug: (m, a) => yaz("debug", m, a),
    info: (m, a) => yaz("info", m, a),
    warn: (m, a) => yaz("warn", m, a),
    error: (m, a) => yaz("error", m, a),
  };
}
