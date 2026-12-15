import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      message: error.message || 'Ha ocurrido un error inesperado.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('PLANAZO ErrorBoundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAFAFA] dark:bg-black text-[#0A0A0A] dark:text-white flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-neutral-950 rounded-3xl p-8 shadow-sm border border-neutral-200/80 dark:border-neutral-800 text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-neutral-100 dark:bg-neutral-900 text-black dark:text-white flex items-center justify-center mx-auto border border-neutral-200 dark:border-neutral-800">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold tracking-tight">Algo se ha cruzado en el plan</h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                Hemos detectado un problema temporal al sincronizar los datos. Puedes recargar la app para continuar.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-black dark:bg-white text-white dark:text-black text-sm font-semibold hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-4 h-4" />
              Recargar PLANAZO
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
