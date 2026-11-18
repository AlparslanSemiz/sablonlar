import { Component, type ErrorInfo, type ReactNode } from "react";
import { t } from "../shared/i18n.ts";

interface Props {
  children: ReactNode;
  onReload?: () => void;
}

interface State {
  failed: boolean;
}

const reloadPage = (): void => window.location.reload();

/** Render hatasında beyaz ekran yerine açıklama gösterir; veriye dokunmaz. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const { onReload = reloadPage } = this.props;
    return (
      <main role="alert" className="mx-auto max-w-xl p-6">
        <h1 className="mb-2 text-2xl font-semibold">{t("app.error.title")}</h1>
        <p className="mb-4">{t("app.error.body")}</p>
        <button
          type="button"
          onClick={onReload}
          className="rounded bg-slate-900 px-4 py-2 text-white"
        >
          {t("app.error.reload")}
        </button>
      </main>
    );
  }
}
