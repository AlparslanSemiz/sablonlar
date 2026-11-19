import { describe, expect, it } from "vitest";
import { yedekDosyasi, yedekKomutu } from "./yedek";

describe("D1 yedek komutu", () => {
  const an = new Date("2026-11-19T08:07:06.123Z");

  it("ortam ve UTC damgalı dosyaya uzak dışa aktarma kurar", () => {
    expect(yedekKomutu("production", an)).toEqual([
      "wrangler",
      "d1",
      "export",
      "DB",
      "--remote",
      "--env",
      "production",
      "--output",
      "yedek/production-20261119T080706Z.sql",
    ]);
  });

  it("staging dosya adı ortamı taşır", () => {
    expect(yedekDosyasi("staging", an)).toBe("yedek/staging-20261119T080706Z.sql");
  });

  it("bilinmeyen ortamı reddeder (yanlışlıkla üst düzey yerel ayar yedeklenmez)", () => {
    expect(() => yedekKomutu("dev", an)).toThrow(/staging ya da production/);
  });
});
