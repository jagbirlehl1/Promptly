import { Component, type ErrorInfo, type ReactNode } from "react";

type Props = { children: ReactNode };

type State = { error: Error | null };

/**
 * Surfaces runtime errors instead of a blank screen (common when a lazy chunk or import fails).
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[Promptly]", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="card">
          <h1>Something went wrong</h1>
          <p className="muted">The page hit an unexpected error. You can reload or go back to the library.</p>
          <pre
            role="alert"
            style={{ whiteSpace: "pre-wrap", fontSize: "0.85rem", marginTop: "1rem" }}
          >
            {this.state.error.message}
          </pre>
          <p style={{ marginTop: "1rem" }}>
            <a href="/scripts">My scripts</a>
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
