// Genel API sözleşmesi: dışa aktarılan adlar bilinçsizce değişmesin (ad eklemek/silmek semver kararıdır).
import { expect, it } from "vitest";
import * as api from "./index.js";

it("genel API yalnız beklenen adları dışa aktarır", () => {
  expect(Object.keys(api).sort()).toEqual(["EN_UZUN_SLUG", "slugla"]);
});
