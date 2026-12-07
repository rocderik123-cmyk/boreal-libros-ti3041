/**
 * Alerta visual ante errores de conexión con botón para reintentar.
 */
import { AlertOctagon, RefreshCw } from 'lucide-react';

export default function ErrorBanner({ message, onRetry }) {
  if (!message) return null;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-950">
      <div className="flex items-start gap-3">
        <AlertOctagon className="w-5 h-5 text-rose-700 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-rose-800">
            Error de comunicación con el Backend
          </p>
          <p className="text-xs text-rose-900 mt-0.5">{message}</p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-300 text-rose-800 hover:bg-rose-100 transition-colors cursor-pointer shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Reintentar
        </button>
      )}
    </div>
  );
}
