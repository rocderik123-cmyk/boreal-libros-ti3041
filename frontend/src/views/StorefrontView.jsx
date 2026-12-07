/**
 * Vista Comercial Principal (Vitrina Editorial de Boreal Libros).
 *
 * Funcionalidades:
 * - Hero destacando el libro principal del catálogo.
 * - Buscador y filtros por Género (N:M), Autor (1:N) y Formato que consultan
 *   directamente al Backend Django (GET /api/v1/libros/?buscar=...&genero=...).
 * - Modal de detalle individual consultado en vivo vía GET /api/v1/libros/{id}/.
 * - Integración directa con el Carrito de Compra.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Eye,
  Search,
  ShoppingBag,
  Sparkles,
  User,
} from 'lucide-react';
import { extractApiErrorMessage, formatearCLP } from '../api/client';
import { autoresService, generosService, librosService } from '../api/services';
import BookCover from '../components/common/BookCover';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingState from '../components/common/LoadingState';
import Modal from '../components/common/Modal';

const FORMATO_LABELS = {
  TAPA_BLANDA: 'Tapa Blanda',
  TAPA_DURA: 'Tapa Dura',
  EBOOK: 'eBook Digital',
  AUDIOLIBRO: 'Audiolibro',
};

export default function StorefrontView({
  cart,
  onAddToCart,
  onGoToAdmin,
  refreshKey,
}) {
  const [libros, setLibros] = useState([]);
  const [autores, setAutores] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filtros conectados en tiempo real hacia la API REST
  const [filters, setFilters] = useState({
    buscar: '',
    autor: '',
    genero: '',
    formato: '',
  });

  // Modal de detalle individual (consulta GET /api/v1/libros/:id/)
  const [detailModal, setDetailModal] = useState({
    open: false,
    loading: false,
    libro: null,
  });

  /** Carga catálogos auxiliares de autores y géneros para las barras de filtros. */
  useEffect(() => {
    let active = true;
    Promise.all([autoresService.getAll(), generosService.getAll()])
      .then(([autData, genData]) => {
        if (!active) return;
        setAutores(autData);
        setGeneros(genData);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [refreshKey]);

  /** Consulta los libros filtrados directamente desde la API en Render/Local. */
  const fetchLibros = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await librosService.getAll(filters);
      setLibros(data);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchLibros();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchLibros, refreshKey]);

  /** Abre la ficha completa del libro consultando GET /api/v1/libros/{id}/ en tiempo real. */
  const handleOpenBookDetail = async (libroId) => {
    setDetailModal({ open: true, loading: true, libro: null });
    try {
      const data = await librosService.getById(libroId);
      setDetailModal({ open: true, loading: false, libro: data });
    } catch {
      setDetailModal({ open: false, loading: false, libro: null });
    }
  };

  const featuredBook = libros.find((b) => b.destacado) || libros[0];

  return (
    <div className="space-y-10 pb-12">
      {/* Hero Editorial Boutique */}
      <section className="bg-gradient-to-br from-slate-900 via-[#1b1926] to-rose-950 text-white border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-amber-200">
              <Sparkles className="w-3.5 h-3.5" />
              Colección Literaria 2026 • Despacho y Descarga Inmediata
            </span>

            <h1 className="font-serif-editorial text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Historias que se quedan contigo, en papel o digital.
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-xl leading-relaxed">
              Explora nuestro catálogo curado por autores y géneros literarios. Cada título, stock
              y pedido se sincroniza en tiempo real con Django REST y PostgreSQL.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#catalogo-libros"
                className="px-6 py-3 rounded-full text-xs sm:text-sm font-bold bg-rose-700 hover:bg-rose-600 text-white shadow-lg shadow-rose-950/40 transition-colors"
              >
                Ver catálogo completo
              </a>
              <button
                type="button"
                onClick={onGoToAdmin}
                className="px-6 py-3 rounded-full text-xs sm:text-sm font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
              >
                Ir a Gestión CRUD
              </button>
            </div>
          </div>

          {/* Tarjeta destacada del libro estrella */}
          <div className="lg:col-span-5">
            {featuredBook && (
              <div
                onClick={() => handleOpenBookDetail(featuredBook.id)}
                className="group bg-white/10 backdrop-blur-md border border-white/15 rounded-3xl p-5 flex items-center gap-5 cursor-pointer hover:bg-white/15 transition-all"
              >
                <div className="w-28 sm:w-32 shrink-0">
                  <BookCover
                    titulo={featuredBook.titulo}
                    autor={featuredBook.autor_detalle?.nombre}
                    portadaUrl={featuredBook.portada_url}
                    generoColor={featuredBook.generos_detalle?.[0]?.color_hex || '#9F1239'}
                    formato={featuredBook.formato}
                  />
                </div>
                <div className="min-w-0 space-y-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                    Recomendado del Mes
                  </span>
                  <h2 className="font-serif-editorial text-lg sm:text-xl font-bold text-white leading-snug">
                    {featuredBook.titulo}
                  </h2>
                  <p className="text-xs text-slate-300">
                    por {featuredBook.autor_detalle?.nombre}
                  </p>
                  <p className="text-base font-extrabold text-amber-200">
                    {formatearCLP(featuredBook.precio_clp)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Catálogo interactivo con filtros reales hacia la API */}
      <section id="catalogo-libros" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-serif-editorial text-2xl sm:text-3xl font-extrabold text-slate-900">
              Catálogo Editorial
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {libros.length} títulos encontrados directamente en la base de datos.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full md:w-auto">
            <div className="relative sm:min-w-[230px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={filters.buscar}
                onChange={(e) => setFilters((f) => ({ ...f, buscar: e.target.value }))}
                placeholder="Buscar título, autor o ISBN..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-xs focus:outline-none focus:border-rose-800"
              />
            </div>

            <select
              value={filters.autor}
              onChange={(e) => setFilters((f) => ({ ...f, autor: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs focus:outline-none focus:border-rose-800"
            >
              <option value="">Todos los autores (1:N)</option>
              {autores.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre} ({a.total_libros})
                </option>
              ))}
            </select>

            <select
              value={filters.formato}
              onChange={(e) => setFilters((f) => ({ ...f, formato: e.target.value }))}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs focus:outline-none focus:border-rose-800"
            >
              <option value="">Todos los formatos</option>
              <option value="TAPA_BLANDA">Tapa Blanda</option>
              <option value="TAPA_DURA">Tapa Dura</option>
              <option value="EBOOK">eBook Digital</option>
              <option value="AUDIOLIBRO">Audiolibro</option>
            </select>
          </div>
        </div>

        {/* Píldoras de Género (Relación N:M) */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilters((f) => ({ ...f, genero: '' }))}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              filters.genero === ''
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-stone-200 hover:border-stone-400'
            }`}
          >
            Todos los géneros
          </button>
          {generos.map((gen) => {
            const active = String(filters.genero) === String(gen.id);
            return (
              <button
                key={gen.id}
                type="button"
                onClick={() => setFilters((f) => ({ ...f, genero: active ? '' : String(gen.id) }))}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-xs'
                    : 'bg-white text-slate-700 border-stone-200 hover:border-stone-400'
                }`}
                style={
                  active ? { backgroundColor: gen.color_hex, borderColor: gen.color_hex } : undefined
                }
              >
                {gen.nombre} ({gen.total_libros})
              </button>
            );
          })}
        </div>

        {error && <ErrorBanner message={error} onRetry={fetchLibros} />}

        {loading ? (
          <LoadingState />
        ) : libros.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-stone-300 py-14 px-4 text-center space-y-2">
            <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              No encontramos libros con esos filtros.
            </p>
            <button
              type="button"
              onClick={() => setFilters({ buscar: '', autor: '', genero: '', formato: '' })}
              className="text-xs font-bold text-rose-800 underline cursor-pointer"
            >
              Limpiar todos los filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {libros.map((libro) => {
              const inCart = cart.some((item) => item.id === libro.id);
              const outOfStock = libro.stock <= 0;
              return (
                <article
                  key={libro.id}
                  className="group bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs hover:shadow-lg transition-all flex flex-col justify-between"
                >
                  <div>
                    <div
                      onClick={() => handleOpenBookDetail(libro.id)}
                      className="cursor-pointer"
                    >
                      <BookCover
                        titulo={libro.titulo}
                        autor={libro.autor_detalle?.nombre}
                        portadaUrl={libro.portada_url}
                        generoColor={libro.generos_detalle?.[0]?.color_hex || '#9F1239'}
                        formato={libro.formato}
                      />
                    </div>

                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex flex-wrap gap-1">
                        {libro.generos_detalle?.slice(0, 2).map((gen) => (
                          <span
                            key={gen.id}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                            style={{ backgroundColor: gen.color_hex }}
                          >
                            {gen.nombre}
                          </span>
                        ))}
                      </div>

                      <h3
                        onClick={() => handleOpenBookDetail(libro.id)}
                        className="font-serif-editorial text-base font-bold text-slate-900 leading-snug line-clamp-2 cursor-pointer hover:text-rose-800"
                      >
                        {libro.titulo}
                      </h3>

                      <p className="text-xs font-medium text-slate-500 flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {libro.autor_detalle?.nombre}
                      </p>

                      <p className="text-[11px] text-slate-400">
                        {FORMATO_LABELS[libro.formato] || libro.formato} •{' '}
                        <span className={outOfStock ? 'text-rose-700 font-bold' : 'text-emerald-700 font-semibold'}>
                          {outOfStock ? 'Agotado' : `${libro.stock} disponibles`}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-slate-900">
                      {formatearCLP(libro.precio_clp)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenBookDetail(libro.id)}
                        className="p-2 rounded-xl border border-stone-200 text-slate-600 hover:bg-stone-100 cursor-pointer"
                        title="Ver ficha completa (GET por ID)"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(libro)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:bg-stone-200 disabled:text-slate-400 disabled:cursor-not-allowed ${
                          inCart
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                            : 'bg-slate-900 text-white hover:bg-rose-800'
                        }`}
                      >
                        {inCart ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            En bolsa
                          </>
                        ) : (
                          <>
                            <ShoppingBag className="w-3.5 h-3.5" />
                            Agregar
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Ficha Detallada del Libro (GET /api/v1/libros/:id/) */}
      <Modal
        isOpen={detailModal.open}
        onClose={() => setDetailModal({ open: false, loading: false, libro: null })}
        title={detailModal.libro?.titulo || 'Consultando ficha del libro...'}
        subtitle={
          detailModal.libro
            ? `${detailModal.libro.autor_detalle?.nombre} (${detailModal.libro.autor_detalle?.nacionalidad})`
            : ''
        }
        maxWidth="max-w-2xl"
      >
        {detailModal.loading ? (
          <LoadingState message="Consultando GET /api/v1/libros/{id}/..." />
        ) : detailModal.libro ? (
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6">
            <div className="sm:col-span-5">
              <BookCover
                titulo={detailModal.libro.titulo}
                autor={detailModal.libro.autor_detalle?.nombre}
                portadaUrl={detailModal.libro.portada_url}
                generoColor={detailModal.libro.generos_detalle?.[0]?.color_hex || '#9F1239'}
                formato={detailModal.libro.formato}
                size="lg"
              />
            </div>

            <div className="sm:col-span-7 space-y-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {detailModal.libro.generos_detalle?.map((gen) => (
                  <span
                    key={gen.id}
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: gen.color_hex }}
                  >
                    {gen.nombre}
                  </span>
                ))}
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{detailModal.libro.sinopsis}</p>

              <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-stone-200 grid grid-cols-2 gap-2.5">
                <div>
                  <span className="text-slate-400 block">ISBN</span>
                  <strong className="font-mono text-slate-800">{detailModal.libro.isbn}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Editorial / Año</span>
                  <strong className="text-slate-800">
                    {detailModal.libro.editorial} ({detailModal.libro.anio_publicacion})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Formato / Páginas</span>
                  <strong className="text-slate-800">
                    {FORMATO_LABELS[detailModal.libro.formato]} • {detailModal.libro.paginas} págs.
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Disponibilidad</span>
                  <strong className="text-emerald-700">{detailModal.libro.stock} en stock</strong>
                </div>
              </div>

              {detailModal.libro.autor_detalle?.biografia && (
                <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                  <span className="font-bold text-slate-800 block mb-0.5">
                    Sobre {detailModal.libro.autor_detalle.nombre}
                  </span>
                  <p className="text-slate-600 leading-relaxed">
                    {detailModal.libro.autor_detalle.biografia}
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                <span className="text-xl font-extrabold text-slate-900">
                  {formatearCLP(detailModal.libro.precio_clp)}
                </span>
                <button
                  type="button"
                  disabled={detailModal.libro.stock <= 0}
                  onClick={() => {
                    onAddToCart(detailModal.libro);
                    setDetailModal({ open: false, loading: false, libro: null });
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 cursor-pointer disabled:bg-stone-300"
                >
                  <ShoppingBag className="w-4 h-4" />
                  {detailModal.libro.stock > 0 ? 'Agregar a mi bolsa' : 'Agotado'}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
