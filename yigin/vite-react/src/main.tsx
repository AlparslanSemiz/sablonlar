import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { composePlatform } from "./app/compose.ts";
import { ErrorBoundary } from "./app/ErrorBoundary.tsx";
import { LocaleSchema, setLocale, t } from "./shared/i18n.ts";
import { readParam } from "./shared/url-params.ts";
import "./index.css";

setLocale(readParam(window.location.search, "lang", LocaleSchema) ?? "tr");

const root = document.getElementById("root");
if (root === null) throw new Error("#root bulunamadı");
// Adaptör seçimi (web / Tauri) bağlamada yapılır; hata olursa boş sayfa yerine ileti gösterilir.
composePlatform()
  .then((platform) =>
    createRoot(root).render(
      <StrictMode>
        <ErrorBoundary>
          <App platform={platform} />
        </ErrorBoundary>
      </StrictMode>,
    ),
  )
  .catch(() => {
    root.textContent = t("app.error.title");
  });
