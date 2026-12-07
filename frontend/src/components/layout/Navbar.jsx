/**
 * Barra de navegación superior de Boreal Libros.
 * Permite alternar entre la Vitrina Comercial y el Panel Administrativo CRUD,
 * visualizar en vivo el estado del Backend/PostgreSQL, abrir el carrito y gestionar JWT.
 */
import {
  Activity,
  BookMarked,
  KeyRound,
  LayoutGrid,
  LogOut,
  RefreshCw,
  ShoppingBag,
  Store,
  UserCheck,
} from 'lucide-react';

export default function Navbar({
  activeView,
  onSelectView,
  cartCount,
  onOpenCart,
  health,
  healthLoading,
  onRefreshHealth,
  user,
  onOpenLogin,
  onLogout,
}) {
  const isOnline = health?.status === 'healthy';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Marca editorial + navegación entre Vitrina y Gestión */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onSelectView('tienda')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="w-9 h-9 rounded-xl bg-rose-900 text-amber-100 flex items-center justify-center shadow-sm">
              <BookMarked className="w-5 h-5" />
            </span>
            <div>
              <span className="font-serif-editorial text-lg font-extrabold tracking-tight text-slate-900 block leading-none">
                Boreal Libros
              </span>
              <span className="text-[10.5px] font-medium text-slate-500">
                Librería Digital • TI3041
              </span>
            </div>
          </button>

          <nav className="flex items-center bg-stone-100 p-1 rounded-xl border border-stone-200">
            <button
              type="button"
              onClick={() => onSelectView('tienda')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeView === 'tienda'
                  ? 'bg-white text-rose-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              Explorar Librería
            </button>
            <button
              type="button"
              onClick={() => onSelectView('admin')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeView === 'admin'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Gestión CRUD
            </button>
          </nav>
        </div>

        {/* Telemetría en vivo + Carrito + Sesión JWT */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border ${
              isOnline
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
              }`}
            />
            <Activity className="w-3.5 h-3.5" />
            <span>{isOnline ? `API Online (${health?.latencyMs ?? 0} ms)` : 'API Offline'}</span>
          </div>

          {isOnline && health?.database && (
            <span className="hidden sm:inline-block text-[11px] font-medium px-2.5 py-1.5 rounded-full bg-stone-100 text-slate-700 border border-stone-200">
              {health.database}
            </span>
          )}

          <button
            type="button"
            onClick={onRefreshHealth}
            disabled={healthLoading}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-stone-100 cursor-pointer disabled:opacity-50"
            title="Refrescar estado de /api/v1/health/"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
          </button>

          {/* Carrito de Compra */}
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-950 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-amber-700" />
            <span>Bolsa</span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-800 text-white text-[10px]">
              {cartCount}
            </span>
          </button>

          {/* Control JWT */}
          {user ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                {user.username}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="p-1.5 rounded-xl text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                title="Cerrar sesión JWT"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              Iniciar Sesión JWT
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
