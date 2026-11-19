/** Sınır kuralları: ihlal derlemeyi kırar. Kural gevşetilmez (docs/MIMARI.md). */
const CEKIRDEK = "^worker/core/";

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "worker-core-saf",
      comment:
        "worker/core/ saf kalır: yalnız kendi içindeki modülleri import eder (framework, astro, platform bağlaması, ağ ve dosya sistemi yok; kural 1, 4).",
      severity: "error",
      from: { path: CEKIRDEK, pathNot: "\\.test\\.ts$" },
      to: { pathNot: CEKIRDEK },
    },
    {
      name: "worker-sayfa-import-etmez",
      comment:
        "Worker, derlenen site kodunu (src/) import etmez; tek bağ dist/ çıktısıdır (kural 2).",
      severity: "error",
      from: { path: "^worker/" },
      to: { path: "^src/" },
    },
    {
      name: "sayfa-worker-import-etmez",
      comment: "Site kodu (src/) worker/ içindekini import etmez; ikisi ayrı çalışma ortamıdır.",
      severity: "error",
      from: { path: "^src/" },
      to: { path: "^worker/" },
    },
    {
      name: "dongu-yok",
      comment: "Döngüsel bağımlılık 0.",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    tsConfig: { fileName: "tsconfig.json" },
    doNotFollow: { path: "node_modules" },
    moduleSystems: ["es6", "cjs"],
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
};
