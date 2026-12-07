/**
 * Componente raíz de la SPA Boreal Libros.
 *
 * Orquesta con hooks nativos (useState, useEffect):
 * - Navegación entre Vitrina Comercial y Panel de Gestión CRUD.
 * - Telemetría continua hacia GET /api/v1/health/.
 * - Carrito de compras conectado a POST /api/v1/pedidos/.
 * - Autenticación SimpleJWT y notificaciones Toast.
 */
import { useCallback, useEffect, useState } from 'react';
import { Loader2, ShoppingBag, Trash2 } from 'lucide-react';
import { extractApiErrorMessage, formatearCLP, tokenStorage } from './api/client';
import { authService, pedidosService, telemetryService } from './api/services';
import LoginModal from './components/auth/LoginModal';
import Modal from './components/common/Modal';
import ToastContainer from './components/common/ToastContainer';
import Navbar from './components/layout/Navbar';
import AdminPanelView from './views/AdminPanelView';
import StorefrontView from './views/StorefrontView';

export default function App() {
  const [activeView, setActiveView] = useState('tienda');
  const [health, setHealth] = useState(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Carrito de compra y modal de Checkout
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    cliente_nombre: '',
    cliente_email: '',
    direccion_envio: '',
    notas: '',
  });
  const [checkoutError, setCheckoutError] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Sesión JWT
  const [user, setUser] = useState(() =>
    tokenStorage.getAccess() ? tokenStorage.getUser() : null
  );
  const [loginModal, setLoginModal] = useState({ open: false, reason: '' });
  const [toasts, setToasts] = useState([]);

  const notify = useCallback((type, title, message) => {
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const checkHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const data = await telemetryService.getHealth();
      setHealth(data);
    } catch {
      setHealth({ status: 'unhealthy' });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    checkHealth();

    if (tokenStorage.getAccess()) {
      authService
        .me()
        .then((res) => {
          if (res?.user) setUser(res.user);
        })
        .catch(() => {});
    }

    const onSessionExpired = () => {
      setUser(null);
      setLoginModal({
        open: true,
        reason: 'Tu sesión JWT expiró. Inicia sesión nuevamente para continuar.',
      });
    };
    window.addEventListener('boreal:session-expired', onSessionExpired);
    return () => window.removeEventListener('boreal:session-expired', onSessionExpired);
  }, [checkHealth]);

  const isAuthenticated = Boolean(user && tokenStorage.getAccess());

  const handleAddToCart = (libro) => {
    setCart((prev) => {
      if (prev.some((item) => item.id === libro.id)) {
        notify('info', 'Ya en tu bolsa', `"${libro.titulo}" ya fue agregado.`);
        return prev;
      }
      notify('success', 'Agregado a la bolsa', `"${libro.titulo}" listo para tu pedido.`);
      return [...prev, libro];
    });
  };

  const handleCheckoutSubmit = async (event) => {
    event.preventDefault();
    if (!isAuthenticated) {
      setCartOpen(false);
      setLoginModal({
        open: true,
        reason: 'Inicia sesión con JWT para confirmar tu pedido en el servidor.',
      });
      return;
    }

    setCheckoutError('');
    setSubmittingOrder(true);
    try {
      const created = await pedidosService.create({
        ...checkoutForm,
        libros: cart.map((item) => item.id),
      });
      notify(
        'success',
        '¡Pedido confirmado!',
        `Folio ${created.folio} registrado por ${formatearCLP(created.total_clp)}.`
      );
      setCart([]);
      setCheckoutForm({ cliente_nombre: '', cliente_email: '', direccion_envio: '', notas: '' });
      setCartOpen(false);
      setRefreshKey((k) => k + 1);
      checkHealth();
    } catch (err) {
      setCheckoutError(extractApiErrorMessage(err));
    } finally {
      setSubmittingOrder(false);
    }
  };

  const cartTotal = cart.reduce((acc, item) => acc + Number(item.precio_clp || 0), 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-slate-900">
      <Navbar
        activeView={activeView}
        onSelectView={setActiveView}
        cartCount={cart.length}
        onOpenCart={() => setCartOpen(true)}
        health={health}
        healthLoading={healthLoading}
        onRefreshHealth={checkHealth}
        user={isAuthenticated ? user : null}
        onOpenLogin={() => setLoginModal({ open: true, reason: '' })}
        onLogout={() => {
          authService.logout();
          setUser(null);
          notify('info', 'Sesión cerrada', 'Modo solo lectura activado.');
        }}
      />

      <main className="flex-1">
        {activeView === 'tienda' ? (
          <StorefrontView
            cart={cart}
            onAddToCart={handleAddToCart}
            onGoToAdmin={() => setActiveView('admin')}
            refreshKey={refreshKey}
          />
        ) : (
          <AdminPanelView
            isAuthenticated={isAuthenticated}
            onRequireAuth={(reason) => setLoginModal({ open: true, reason })}
            notify={notify}
            onCatalogMutated={() => {
              setRefreshKey((k) => k + 1);
              checkHealth();
            }}
          />
        )}
      </main>

      <footer className="bg-white border-t border-stone-200 py-6 text-center text-xs text-slate-500">
        <p className="font-bold text-slate-800">Boreal Libros • Arquitectura Full-Stack Desacoplada</p>
        <p className="mt-1">Django REST + SimpleJWT + PostgreSQL (Render) + React JS</p>
      </footer>

      {/* Modal Bolsa / Finalizar Pedido */}
      <Modal
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        title="Tu Bolsa de Libros"
        subtitle="Confirma tus datos para registrar el pedido (POST /api/v1/pedidos/)"
        maxWidth="max-w-lg"
      >
        {cart.length === 0 ? (
          <div className="text-center py-8 space-y-2">
            <ShoppingBag className="w-8 h-8 text-stone-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Tu bolsa está vacía.</p>
            <p className="text-xs text-slate-500">Agrega libros desde el catálogo para probar un pedido en vivo.</p>
          </div>
        ) : (
          <form onSubmit={handleCheckoutSubmit} className="space-y-4">
            <div className="space-y-2 max-h-44 overflow-y-auto">
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAF8F5] border border-stone-200 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">{item.titulo}</p>
                    <p className="text-[11px] text-slate-500">{formatearCLP(item.precio_clp)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCart((prev) => prev.filter((i) => i.id !== item.id))}
                    className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-between items-center px-3 py-2 rounded-xl bg-slate-900 text-white text-xs">
              <span>Total estimado:</span>
              <strong className="text-base text-amber-200">{formatearCLP(cartTotal)}</strong>
            </div>

            {checkoutError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                {checkoutError}
              </div>
            )}

            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={checkoutForm.cliente_nombre}
                onChange={(e) =>
                  setCheckoutForm((p) => ({ ...p, cliente_nombre: e.target.value }))
                }
                placeholder="Tu nombre completo *"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
              <input
                type="email"
                required
                value={checkoutForm.cliente_email}
                onChange={(e) =>
                  setCheckoutForm((p) => ({ ...p, cliente_email: e.target.value }))
                }
                placeholder="Correo electrónico *"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
              <input
                type="text"
                required
                value={checkoutForm.direccion_envio}
                onChange={(e) =>
                  setCheckoutForm((p) => ({ ...p, direccion_envio: e.target.value }))
                }
                placeholder="Dirección de despacho o entrega digital *"
                className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200 cursor-pointer"
              >
                Seguir mirando
              </button>
              <button
                type="submit"
                disabled={submittingOrder}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 cursor-pointer disabled:opacity-60"
              >
                {submittingOrder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Confirmar Pedido
              </button>
            </div>
          </form>
        )}
      </Modal>

      <LoginModal
        isOpen={loginModal.open}
        onClose={() => setLoginModal({ open: false, reason: '' })}
        user={isAuthenticated ? user : null}
        onLoginSuccess={(u) => {
          setUser(u);
          setLoginModal({ open: false, reason: '' });
          notify('success', 'Sesión JWT activa', `Bienvenido ${u.username}.`);
        }}
        promptReason={loginModal.reason}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
}
