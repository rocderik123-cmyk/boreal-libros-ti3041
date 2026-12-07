/**
 * Spinner de carga asíncrona mientras llegan los datos desde la API.
 */
import { Loader2 } from 'lucide-react';

export default function LoadingState({ message = 'Cargando catálogo de Boreal Libros...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
      <Loader2 className="w-8 h-8 text-rose-800 animate-spin" />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
