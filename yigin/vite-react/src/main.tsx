import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { ErrorBoundary } from "./app/ErrorBoundary.tsx";
import { LocaleSchema, setLocale } from "./shared/i18n.ts";
import { readParam } from "./shared/url-params.ts";
import "./index.css";

setLocale(readParam(window.location.search, "lang", LocaleSchema) ?? "tr");

const root = document.getElementById("root");
if (root === null) throw new Error("#root bulunamadı");
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
