/**
 * Modal de Autenticación JWT (Bonificación +10 puntos).
 *
 * Incluye botón de autocompletado demo ("admin / Inacap2026*") y verificación
 * directa del endpoint privado GET /api/v1/auth/me/ con Bearer token.
 */
import { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, ShieldCheck, Sparkles } from 'lucide-react';
import { extractApiErrorMessage, tokenStorage } from '../../api/client';
import { authService } from '../../api/services';
import Modal from '../common/Modal';

export default function LoginModal({ isOpen, onClose, user, onLoginSuccess, promptReason }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [meResult, setMeResult] = useState(null);
  const [verifyingMe, setVerifyingMe] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await authService.login(username.trim(), password);
      onLoginSuccess(data.user);
      setPassword('');
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  /** Rellena en 1 clic las credenciales creadas automáticamente por seed_demo. */
  const handleFillDemo = () => {
    setUsername('admin');
    setPassword('Inacap2026*');
    setError('');
  };

  /** Prueba en vivo el endpoint protegido GET /api/v1/auth/me/ enviando el token Bearer. */
  const handleCheckMe = async () => {
    setVerifyingMe(true);
    setError('');
    try {
      const data = await authService.me();
      setMeResult(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setVerifyingMe(false);
    }
  };

  const activeToken = tokenStorage.getAccess();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Sesión Segura con JWT (SimpleJWT)"
      subtitle="Necesario para crear, editar o eliminar libros, autores, géneros y confirmar pedidos"
      maxWidth="max-w-lg"
    >
      <div className="space-y-4">
        {promptReason && !user && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <strong>Protección activa:</strong> {promptReason}
          </div>
        )}

        {user && activeToken ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-950 space-y-1">
                <p className="font-bold">
                  Conectado como {user.username} ({user.rol})
                </p>
                <p>
                  Cada operación de escritura envía la cabecera{' '}
                  <code className="font-mono">Authorization: Bearer &lt;token&gt;</code>.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                Extracto de Access Token JWT
              </label>
              <div className="p-2.5 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] break-all">
                {activeToken.slice(0, 72)}...
              </div>
            </div>

            <button
              type="button"
              onClick={handleCheckMe}
              disabled={verifyingMe}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer disabled:opacity-60"
            >
              {verifyingMe ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
              Probar endpoint privado GET /auth/me/
            </button>

            {meResult && (
              <pre className="p-3 rounded-xl bg-stone-100 border border-stone-200 text-[11px] font-mono text-slate-800 overflow-x-auto">
                {JSON.stringify(meResult, null, 2)}
              </pre>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF8F5] border border-stone-200">
              <div className="text-xs text-slate-600">
                <p className="font-bold text-slate-900">Cuenta Demo Lista</p>
                <p className="font-mono text-[11px]">admin / Inacap2026*</p>
              </div>
              <button
                type="button"
                onClick={handleFillDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Autocompletar Demo
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Usuario</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="ej. admin"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-rose-800"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 text-sm focus:outline-none focus:border-rose-800"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 cursor-pointer disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <KeyRound className="w-3.5 h-3.5" />
                )}
                Obtener Token JWT
              </button>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
