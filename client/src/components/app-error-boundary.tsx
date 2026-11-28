import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = {
  children: ReactNode;
};

type State = {
  hasError: boolean;
};

export default class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Application rendering failed:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          style={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            padding: 24,
            background: "#fff",
            color: "#17212b",
            fontFamily: "system-ui, sans-serif",
            textAlign: "center",
          }}
        >
          <section style={{ width: "min(100%, 420px)" }}>
            <h1 style={{ margin: "0 0 12px", fontSize: 24 }}>
              L’application a rencontré une erreur
            </h1>
            <p style={{ margin: "0 0 24px", lineHeight: 1.5, color: "#53616d" }}>
              Recharge la page pour réessayer. Si le problème revient, contacte le support.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 48,
                padding: "0 24px",
                border: 0,
                borderRadius: 8,
                background: "#a9cf3a",
                color: "#17212b",
                fontSize: 16,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Recharger la page
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
