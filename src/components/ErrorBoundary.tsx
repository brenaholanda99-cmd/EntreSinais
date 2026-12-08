import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocorreu um erro inesperado na aplicação.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('EntreSinais ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (this.state.message.includes('Missing or insufficient permissions')) {
        friendly =
          'Acesso negado pelas regras de segurança: seu perfil atual não tem autorização para esta operação ou para visualizar atividades não liberadas.';
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[var(--es-bg)] p-6 text-[var(--es-text)]">
          <div className="max-w-lg rounded-2xl border border-[var(--es-danger-border)] bg-[var(--es-surface)] p-6 space-y-4 shadow-lg">
            <h1 className="text-xl font-extrabold text-[var(--es-danger-text)]">
              Permissão ou carregamento interrompido
            </h1>
            <p className="text-sm text-[var(--es-muted)] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-[var(--es-btn-blue)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--es-btn-blue-hover)] cursor-pointer"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
