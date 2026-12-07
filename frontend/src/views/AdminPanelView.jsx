/**
 * Panel Administrativo Completo (CRUD en vivo para Libros, Autores, Géneros y Pedidos).
 *
 * Permite demostrar todos los verbos HTTP (GET, POST, PUT, PATCH, DELETE),
 * las relaciones 1:N (Autor -> Libro con PROTECT) y N:M (Libro <-> Género / Pedido),
 * y el control de errores 400 JSON cuando el servidor bloquea acciones inválidas.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  DollarSign,
  Loader2,
  PackageCheck,
  Pencil,
  Plus,
  ShoppingCart,
  Tags,
  Trash2,
  Users,
} from 'lucide-react';
import { extractApiErrorMessage, formatearCLP } from '../api/client';
import {
  autoresService,
  generosService,
  librosService,
  pedidosService,
  telemetryService,
} from '../api/services';
import BookCover from '../components/common/BookCover';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingState from '../components/common/LoadingState';
import Modal from '../components/common/Modal';

const ESTADO_PEDIDO_STYLES = {
  PENDIENTE: 'bg-amber-50 text-amber-800 border-amber-200',
  PAGADO: 'bg-sky-50 text-sky-800 border-sky-200',
  ENVIADO: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  ENTREGADO: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  CANCELADO: 'bg-rose-50 text-rose-800 border-rose-200',
};

export default function AdminPanelView({
  isAuthenticated,
  onRequireAuth,
  notify,
  onCatalogMutated,
}) {
  const [tab, setTab] = useState('libros');
  const [summary, setSummary] = useState(null);
  const [libros, setLibros] = useState([]);
  const [autores, setAutores] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal de formulario unificado según entidad ('libro' | 'autor' | 'genero' | 'pedido')
  const [modalForm, setModalForm] = useState({ open: false, entity: null, editing: null });
  const [formState, setFormState] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirmación de eliminación
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  /** Carga todos los recursos y KPIs en paralelo desde el Backend. */
  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, librosData, autoresData, generosData, pedidosData] = await Promise.all([
        telemetryService.getDashboard(),
        librosService.getAll(),
        autoresService.getAll(),
        generosService.getAll(),
        pedidosService.getAll(),
      ]);
      setSummary(dashData);
      setLibros(librosData);
      setAutores(autoresData);
      setGeneros(generosData);
      setPedidos(pedidosData);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  /** Abre el modal de creación o edición verificando primero autenticación JWT. */
  const openForm = (entity, editing = null) => {
    if (!isAuthenticated) {
      onRequireAuth('Inicia sesión con JWT para crear o modificar registros.');
      return;
    }
    setFormError('');

    if (entity === 'libro') {
      setFormState(
        editing
          ? {
              isbn: editing.isbn,
              titulo: editing.titulo,
              sinopsis: editing.sinopsis,
              precio_clp: String(editing.precio_clp),
              stock: String(editing.stock),
              anio_publicacion: String(editing.anio_publicacion),
              editorial: editing.editorial,
              paginas: String(editing.paginas),
              formato: editing.formato,
              portada_url: editing.portada_url || '',
              destacado: Boolean(editing.destacado),
              autor: String(editing.autor),
              generos: editing.generos || [],
            }
          : {
              isbn: '',
              titulo: '',
              sinopsis: '',
              precio_clp: '15990',
              stock: '10',
              anio_publicacion: '2026',
              editorial: 'Editorial Boreal',
              paginas: '250',
              formato: 'TAPA_BLANDA',
              portada_url: '',
              destacado: false,
              autor: autores[0]?.id ? String(autores[0].id) : '',
              generos: generos[0]?.id ? [generos[0].id] : [],
            }
      );
    } else if (entity === 'autor') {
      setFormState(
        editing
          ? {
              nombre: editing.nombre,
              nacionalidad: editing.nacionalidad,
              biografia: editing.biografia || '',
              anio_nacimiento: editing.anio_nacimiento ? String(editing.anio_nacimiento) : '',
              sitio_web: editing.sitio_web || '',
            }
          : {
              nombre: '',
              nacionalidad: 'Chile',
              biografia: '',
              anio_nacimiento: '',
              sitio_web: '',
            }
      );
    } else if (entity === 'genero') {
      setFormState(
        editing
          ? {
              nombre: editing.nombre,
              slug: editing.slug,
              color_hex: editing.color_hex,
              descripcion: editing.descripcion || '',
            }
          : {
              nombre: '',
              slug: '',
              color_hex: '#9F1239',
              descripcion: '',
            }
      );
    } else if (entity === 'pedido') {
      setFormState(
        editing
          ? {
              folio: editing.folio,
              cliente_nombre: editing.cliente_nombre,
              cliente_email: editing.cliente_email,
              direccion_envio: editing.direccion_envio,
              estado: editing.estado,
              notas: editing.notas || '',
              libros: editing.libros || [],
            }
          : {
              folio: '',
              cliente_nombre: '',
              cliente_email: '',
              direccion_envio: '',
              estado: 'PENDIENTE',
              notas: '',
              libros: libros[0]?.id ? [libros[0].id] : [],
            }
      );
    }

    setModalForm({ open: true, entity, editing });
  };

  /** Alterna la selección en arreglos N:M (generos en Libro o libros en Pedido). */
  const toggleMultiId = (fieldName, id) => {
    setFormState((prev) => {
      const current = prev[fieldName] || [];
      return {
        ...prev,
        [fieldName]: current.includes(id)
          ? current.filter((item) => item !== id)
          : [...current, id],
      };
    });
  };

  /** Guarda cambios mediante POST (crear) o PUT (editar). */
  const handleSaveForm = async (event) => {
    event.preventDefault();
    setFormError('');
    setSaving(true);

    const { entity, editing } = modalForm;
    try {
      if (entity === 'libro') {
        const payload = {
          ...formState,
          precio_clp: Number(formState.precio_clp),
          stock: Number(formState.stock),
          anio_publicacion: Number(formState.anio_publicacion),
          paginas: Number(formState.paginas),
          autor: Number(formState.autor),
        };
        if (editing) {
          await librosService.update(editing.id, payload);
          notify('success', 'Libro actualizado', `"${payload.titulo}" guardado.`);
        } else {
          await librosService.create(payload);
          notify('success', 'Libro creado', `"${payload.titulo}" agregado al catálogo.`);
        }
      } else if (entity === 'autor') {
        const payload = {
          ...formState,
          anio_nacimiento: formState.anio_nacimiento ? Number(formState.anio_nacimiento) : null,
        };
        if (editing) {
          await autoresService.update(editing.id, payload);
          notify('success', 'Autor actualizado', `${payload.nombre} guardado.`);
        } else {
          await autoresService.create(payload);
          notify('success', 'Autor creado', `${payload.nombre} registrado.`);
        }
      } else if (entity === 'genero') {
        if (editing) {
          await generosService.update(editing.id, formState);
          notify('success', 'Género actualizado', `${formState.nombre} guardado.`);
        } else {
          await generosService.create(formState);
          notify('success', 'Género creado', `${formState.nombre} añadido.`);
        }
      } else if (entity === 'pedido') {
        if (editing) {
          await pedidosService.update(editing.id, formState);
          notify('success', 'Pedido actualizado', `Pedido ${editing.folio} modificado (PUT).`);
        } else {
          await pedidosService.create(formState);
          notify('success', 'Pedido creado', 'Orden de compra registrada en PostgreSQL.');
        }
      }

      setModalForm({ open: false, entity: null, editing: null });
      await fetchAll();
      onCatalogMutated?.();
    } catch (err) {
      setFormError(extractApiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  /** Actualización rápida parcial con HTTP PATCH (ej. estado del pedido o stock de libro). */
  const handleQuickPatch = async (service, id, payload, successTitle) => {
    if (!isAuthenticated) {
      onRequireAuth('Inicia sesión con JWT para actualizar registros.');
      return;
    }
    try {
      await service.patch(id, payload);
      notify('info', 'Actualizado (PATCH)', successTitle);
      await fetchAll();
      onCatalogMutated?.();
    } catch (err) {
      notify('error', 'Error al actualizar', extractApiErrorMessage(err));
    }
  };

  /** Ejecuta HTTP DELETE y captura errores de integridad referencial (ProtectedError 400). */
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { entity, id } = deleteTarget;
      let res;
      if (entity === 'libro') res = await librosService.remove(id);
      if (entity === 'autor') res = await autoresService.remove(id);
      if (entity === 'genero') res = await generosService.remove(id);
      if (entity === 'pedido') res = await pedidosService.remove(id);

      notify('success', 'Eliminado (200 OK JSON)', res?.message || 'Registro eliminado.');
      setDeleteTarget(null);
      await fetchAll();
      onCatalogMutated?.();
    } catch (err) {
      notify('error', 'Operación bloqueada por la API', extractApiErrorMessage(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const kpis = summary?.kpis;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif-editorial text-2xl sm:text-3xl font-extrabold text-slate-900">
            Panel de Gestión Editorial (CRUD)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Administra en tiempo real los 4 modelos conectados por Django REST Framework y JWT.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const map = { libros: 'libro', autores: 'autor', generos: 'genero', pedidos: 'pedido' };
            openForm(map[tab], null);
          }}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 transition-colors cursor-pointer shadow-xs self-start"
        >
          <Plus className="w-4 h-4" />
          Nuevo {tab === 'libros' ? 'Libro' : tab === 'autores' ? 'Autor' : tab === 'generos' ? 'Género' : 'Pedido'}
        </button>
      </div>

      {/* KPIs ejecutivos */}
      {kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Títulos en Catálogo</span>
              <BookOpen className="w-4 h-4 text-rose-800" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpis.total_libros}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{kpis.stock_total} unidades totales</p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Autores (1:N PROTECT)</span>
              <Users className="w-4 h-4 text-slate-700" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpis.total_autores}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{kpis.total_generos} géneros literarios</p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Pedidos Registrados</span>
              <ShoppingCart className="w-4 h-4 text-indigo-700" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-1.5">{kpis.total_pedidos}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Relación N:M con Libros</p>
          </div>

          <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between text-xs text-slate-500 font-semibold">
              <span>Ventas Activas</span>
              <DollarSign className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-800 mt-1.5">
              {formatearCLP(kpis.ingresos_estimados_clp)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Calculado en servidor</p>
          </div>
        </div>
      )}

      {/* Pestañas de las 4 entidades */}
      <div className="flex flex-wrap gap-2 border-b border-stone-200 pb-2">
        {[
          { id: 'libros', label: `Libros (${libros.length})`, icon: BookOpen },
          { id: 'autores', label: `Autores (${autores.length})`, icon: Users },
          { id: 'generos', label: `Géneros N:M (${generos.length})`, icon: Tags },
          { id: 'pedidos', label: `Pedidos N:M (${pedidos.length})`, icon: PackageCheck },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-stone-200 hover:bg-stone-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchAll} />}

      {loading ? (
        <LoadingState message="Sincronizando tablas con la base de datos..." />
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden">
          {/* TABLA LIBROS */}
          {tab === 'libros' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-200 uppercase text-[10.5px] tracking-wider">
                    <th className="py-3 px-4">Libro / ISBN</th>
                    <th className="py-3 px-4">Autor (1:N)</th>
                    <th className="py-3 px-4">Géneros (N:M)</th>
                    <th className="py-3 px-4">Precio</th>
                    <th className="py-3 px-4">Stock (PATCH)</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {libros.map((libro) => (
                    <tr key={libro.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <BookCover
                            titulo={libro.titulo}
                            autor={libro.autor_detalle?.nombre}
                            portadaUrl={libro.portada_url}
                            generoColor={libro.generos_detalle?.[0]?.color_hex || '#9F1239'}
                            size="sm"
                          />
                          <div>
                            <p className="font-bold text-slate-900">{libro.titulo}</p>
                            <p className="font-mono text-[11px] text-slate-500">
                              {libro.isbn} • {libro.formato}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {libro.autor_detalle?.nombre}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[180px]">
                          {libro.generos_detalle?.map((g) => (
                            <span
                              key={g.id}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                              style={{ backgroundColor: g.color_hex }}
                            >
                              {g.nombre}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-900">
                        {formatearCLP(libro.precio_clp)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickPatch(
                                librosService,
                                libro.id,
                                { stock: Math.max(0, libro.stock - 1) },
                                `Stock de "${libro.titulo}" ajustado.`
                              )
                            }
                            className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <span className="font-mono font-bold w-6 text-center">{libro.stock}</span>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickPatch(
                                librosService,
                                libro.id,
                                { stock: libro.stock + 1 },
                                `Stock de "${libro.titulo}" incrementado.`
                              )
                            }
                            className="w-6 h-6 rounded-md bg-stone-100 hover:bg-stone-200 font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openForm('libro', libro)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                            title="Editar (PUT)"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireAuth('Inicia sesión con JWT para eliminar libros.');
                                return;
                              }
                              setDeleteTarget({ entity: 'libro', id: libro.id, name: libro.titulo });
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                            title="Eliminar (DELETE)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TABLA AUTORES */}
          {tab === 'autores' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-200 uppercase text-[10.5px] tracking-wider">
                    <th className="py-3 px-4">Autor / Biografía</th>
                    <th className="py-3 px-4">Nacionalidad</th>
                    <th className="py-3 px-4 text-center">Libros Asociados</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {autores.map((autor) => (
                    <tr key={autor.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4 max-w-md">
                        <p className="font-bold text-slate-900">{autor.nombre}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                          {autor.biografia || 'Sin reseña biográfica.'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 font-medium">
                        {autor.nacionalidad}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">
                        {autor.total_libros}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openForm('autor', autor)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireAuth('Inicia sesión con JWT para eliminar autores.');
                                return;
                              }
                              setDeleteTarget({
                                entity: 'autor',
                                id: autor.id,
                                name: `${autor.nombre} (${autor.total_libros} libros)`,
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TABLA GÉNEROS */}
          {tab === 'generos' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-200 uppercase text-[10.5px] tracking-wider">
                    <th className="py-3 px-4">Género</th>
                    <th className="py-3 px-4">Slug</th>
                    <th className="py-3 px-4">Descripción</th>
                    <th className="py-3 px-4 text-center">Libros</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {generos.map((gen) => (
                    <tr key={gen.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4">
                        <span
                          className="px-3 py-1 rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: gen.color_hex }}
                        >
                          {gen.nombre}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-500">{gen.slug}</td>
                      <td className="py-3.5 px-4 text-slate-600">{gen.descripcion}</td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900">
                        {gen.total_libros}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openForm('genero', gen)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireAuth('Inicia sesión con JWT para eliminar géneros.');
                                return;
                              }
                              setDeleteTarget({ entity: 'genero', id: gen.id, name: gen.nombre });
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TABLA PEDIDOS */}
          {tab === 'pedidos' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-900 text-slate-200 uppercase text-[10.5px] tracking-wider">
                    <th className="py-3 px-4">Folio / Cliente</th>
                    <th className="py-3 px-4">Libros (N:M)</th>
                    <th className="py-3 px-4">Total CLP</th>
                    <th className="py-3 px-4">Estado (PATCH)</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {pedidos.map((ped) => (
                    <tr key={ped.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4">
                        <p className="font-mono text-[11px] font-bold text-rose-800">{ped.folio}</p>
                        <p className="font-bold text-slate-900">{ped.cliente_nombre}</p>
                        <p className="text-[11px] text-slate-500">{ped.cliente_email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {ped.libros_detalle?.map((l) => (
                            <span
                              key={l.id}
                              className="px-2 py-0.5 rounded-md bg-stone-100 border border-stone-200 text-[11px] font-medium text-slate-700"
                            >
                              {l.titulo}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-slate-900">
                        {formatearCLP(ped.total_clp)}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={ped.estado}
                          onChange={(e) =>
                            handleQuickPatch(
                              pedidosService,
                              ped.id,
                              { estado: e.target.value },
                              `Pedido ${ped.folio} → ${e.target.value}`
                            )
                          }
                          className={`px-3 py-1 rounded-full border text-[11px] font-bold cursor-pointer ${
                            ESTADO_PEDIDO_STYLES[ped.estado] || ''
                          }`}
                        >
                          <option value="PENDIENTE">Pendiente</option>
                          <option value="PAGADO">Pagado</option>
                          <option value="ENVIADO">Enviado</option>
                          <option value="ENTREGADO">Entregado</option>
                          <option value="CANCELADO">Cancelado</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => openForm('pedido', ped)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                            title="Editar pedido (PUT)"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireAuth('Inicia sesión con JWT para eliminar pedidos.');
                                return;
                              }
                              setDeleteTarget({
                                entity: 'pedido',
                                id: ped.id,
                                name: `${ped.folio} (${ped.cliente_nombre})`,
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
                            title="Eliminar pedido (DELETE)"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal dinámico Crear / Editar */}
      <Modal
        isOpen={modalForm.open}
        onClose={() => setModalForm({ open: false, entity: null, editing: null })}
        title={`${modalForm.editing ? 'Editar' : 'Nuevo'} ${modalForm.entity || ''}`}
      >
        <form onSubmit={handleSaveForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
              {formError}
            </div>
          )}

          {modalForm.entity === 'libro' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">ISBN *</label>
                  <input
                    type="text"
                    required
                    value={formState.isbn || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, isbn: e.target.value }))}
                    placeholder="978-9560000123"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Autor (1:N) *</label>
                  <select
                    required
                    value={formState.autor || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, autor: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    <option value="">Selecciona autor...</option>
                    {autores.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Título del Libro *</label>
                  <input
                    type="text"
                    required
                    value={formState.titulo || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, titulo: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Precio CLP *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formState.precio_clp || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, precio_clp: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Stock *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formState.stock || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, stock: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Editorial *</label>
                  <input
                    type="text"
                    required
                    value={formState.editorial || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, editorial: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Formato *</label>
                  <select
                    value={formState.formato || 'TAPA_BLANDA'}
                    onChange={(e) => setFormState((p) => ({ ...p, formato: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    <option value="TAPA_BLANDA">Tapa Blanda</option>
                    <option value="TAPA_DURA">Tapa Dura</option>
                    <option value="EBOOK">eBook Digital</option>
                    <option value="AUDIOLIBRO">Audiolibro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Año Publicación *</label>
                  <input
                    type="number"
                    required
                    min="1000"
                    value={formState.anio_publicacion || '2026'}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, anio_publicacion: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Páginas *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formState.paginas || '200'}
                    onChange={(e) => setFormState((p) => ({ ...p, paginas: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">
                    URL de Portada (opcional: si se deja vacía se genera tapa dura automática)
                  </label>
                  <input
                    type="url"
                    value={formState.portada_url || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, portada_url: e.target.value }))}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Géneros (N:M)</label>
                <div className="flex flex-wrap gap-2">
                  {generos.map((g) => {
                    const selected = (formState.generos || []).includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => toggleMultiId('generos', g.id)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                          selected ? 'text-white' : 'bg-white text-slate-700 border-stone-300'
                        }`}
                        style={
                          selected
                            ? { backgroundColor: g.color_hex, borderColor: g.color_hex }
                            : undefined
                        }
                      >
                        {selected ? '✓ ' : '+ '}
                        {g.nombre}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Sinopsis *</label>
                <textarea
                  rows={3}
                  required
                  value={formState.sinopsis || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, sinopsis: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
            </div>
          )}

          {modalForm.entity === 'autor' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Nombre *</label>
                  <input
                    type="text"
                    required
                    value={formState.nombre || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, nombre: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Nacionalidad *</label>
                  <input
                    type="text"
                    required
                    value={formState.nacionalidad || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, nacionalidad: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Biografía</label>
                <textarea
                  rows={3}
                  value={formState.biografia || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, biografia: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
            </div>
          )}

          {modalForm.entity === 'genero' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={formState.nombre || ''}
                  onChange={(e) => {
                    const nombre = e.target.value;
                    setFormState((p) => ({
                      ...p,
                      nombre,
                      slug: modalForm.editing
                        ? p.slug
                        : nombre
                            .toLowerCase()
                            .normalize('NFD')
                            .replace(/[\u0300-\u036f]/g, '')
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, ''),
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Slug *</label>
                  <input
                    type="text"
                    required
                    value={formState.slug || ''}
                    onChange={(e) => setFormState((p) => ({ ...p, slug: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Color (#RRGGBB)</label>
                  <input
                    type="color"
                    value={formState.color_hex || '#9F1239'}
                    onChange={(e) => setFormState((p) => ({ ...p, color_hex: e.target.value }))}
                    className="w-full h-9 rounded-xl border border-stone-300 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Descripción</label>
                <input
                  type="text"
                  value={formState.descripcion || ''}
                  onChange={(e) => setFormState((p) => ({ ...p, descripcion: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                />
              </div>
            </div>
          )}

          {modalForm.entity === 'pedido' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Cliente *</label>
                  <input
                    type="text"
                    required
                    value={formState.cliente_nombre || ''}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, cliente_nombre: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={formState.cliente_email || ''}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, cliente_email: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold mb-1">Dirección de envío *</label>
                  <input
                    type="text"
                    required
                    value={formState.direccion_envio || ''}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, direccion_envio: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Estado</label>
                  <select
                    value={formState.estado || 'PENDIENTE'}
                    onChange={(e) => setFormState((p) => ({ ...p, estado: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs bg-white"
                  >
                    <option value="PENDIENTE">Pendiente</option>
                    <option value="PAGADO">Pagado</option>
                    <option value="ENVIADO">Enviado</option>
                    <option value="ENTREGADO">Entregado</option>
                    <option value="CANCELADO">Cancelado</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">Libros del Pedido (N:M)</label>
                <div className="max-h-40 overflow-y-auto border border-stone-200 rounded-xl p-2 space-y-1">
                  {libros.map((l) => {
                    const checked = (formState.libros || []).includes(l.id);
                    return (
                      <label
                        key={l.id}
                        className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-stone-50 text-xs cursor-pointer"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMultiId('libros', l.id)}
                          />
                          <span>{l.titulo}</span>
                        </span>
                        <span className="font-mono text-slate-500">{formatearCLP(l.precio_clp)}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalForm({ open: false, entity: null, editing: null })}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-800 hover:bg-rose-900 cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Guardar
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title="Confirmar Eliminación"
        message={
          deleteTarget
            ? `¿Seguro deseas eliminar "${deleteTarget.name}"? Si es un autor con libros publicados, Django protegerá la integridad referencial respondiendo HTTP 400.`
            : ''
        }
      />
    </div>
  );
}
