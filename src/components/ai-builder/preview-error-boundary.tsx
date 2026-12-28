import { Component, type ReactNode } from "react";

/**
 * Blindagem do preview: qualquer exceção dentro do app gerado é contida aqui,
 * nunca derruba a Nexora (evita a tela "This page didn't load").
 */
export class PreviewErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[preview-error-boundary]", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-sm font-semibold text-foreground">
          Não foi possível renderizar esta parte do aplicativo
        </p>
        <p className="max-w-md text-xs text-muted-foreground">
          {this.state.error.message}
        </p>
        <button
          type="button"
          onClick={() => this.setState({ error: null })}
          className="rounded-full border border-border px-4 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
        >
          Tentar novamente
        </button>
      </div>
    );
  }
}
