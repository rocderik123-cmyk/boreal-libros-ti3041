/**
 * Notificaciones flotantes (Toasts) para dar retroalimentación inmediata al usuario.
 */
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const STYLES = {
  success: {
    box: 'bg-emerald-950 text-emerald-50 border-emerald-700',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  error: {
    box: 'bg-rose-950 text-rose-50 border-rose-700',
    icon: AlertCircle,
    iconColor: 'text-rose-400',
  },
  info: {
    box: 'bg-slate-900 text-slate-50 border-slate-700',
    icon: Info,
    iconColor: 'text-amber-300',
  },
};

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const cfg = STYLES[toast.type] || STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-xl ${cfg.box}`}
          >
            <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${cfg.iconColor}`} />
            <div className="flex-1 min-w-0">
              {toast.title && <p className="text-xs font-bold">{toast.title}</p>}
              <p className="text-xs opacity-90 leading-snug mt-0.5">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="p-1 rounded hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="Cerrar notificación"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
