/**
 * Componente de portada editorial de libro con respaldo visual elegante.
 *
 * Si el libro posee portada_url válida, muestra la fotografía con sombra y lomo;
 * si no tiene URL o falla la carga (onError), renderiza automáticamente una portada
 * tipográfica de tapa dura usando el color de su género para evitar imágenes rotas.
 */
import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

export default function BookCover({
  titulo,
  autor,
  portadaUrl,
  generoColor = '#9F1239',
  formato,
  size = 'md',
}) {
  const [imgError, setImgError] = useState(false);

  // Reiniciar estado de error cuando cambia la URL al abrir otro libro o editar
  useEffect(() => {
    setImgError(false);
  }, [portadaUrl]);

  const sizeClasses =
    size === 'sm'
      ? 'w-12 h-16 rounded-md'
      : size === 'lg'
      ? 'w-full aspect-[3/4] rounded-2xl'
      : 'w-full aspect-[3/4] rounded-xl';

  const hasImage = Boolean(portadaUrl && !imgError);

  return (
    <div
      className={`relative overflow-hidden shadow-md border border-stone-200/80 select-none ${sizeClasses}`}
      style={{ backgroundColor: generoColor }}
    >
      {/* Efecto sutil de lomo de libro en el borde izquierdo */}
      <div className="absolute inset-y-0 left-0 w-2.5 bg-gradient-to-r from-black/30 to-transparent z-10 pointer-events-none" />

      {hasImage ? (
        <img
          src={portadaUrl}
          alt={`Portada de ${titulo}`}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      ) : (
        <div className="w-full h-full p-3.5 flex flex-col justify-between text-white bg-gradient-to-br from-white/10 via-transparent to-black/45">
          <div className="border border-amber-200/35 rounded-lg p-2.5 h-full flex flex-col justify-between">
            <div className="flex items-center justify-between text-[9px] uppercase tracking-widest text-amber-100/85">
              <span>Boreal</span>
              {size !== 'sm' && <BookOpen className="w-3.5 h-3.5 opacity-80" />}
            </div>

            {size !== 'sm' && (
              <div className="my-auto py-2">
                <p className="font-serif-editorial font-bold text-sm sm:text-base leading-snug line-clamp-3 text-white drop-shadow-xs">
                  {titulo}
                </p>
              </div>
            )}

            {size !== 'sm' && (
              <div className="pt-2 border-t border-white/20">
                <p className="text-[11px] font-medium text-amber-100 truncate">
                  {autor || 'Edición Literaria'}
                </p>
                {formato && (
                  <p className="text-[9px] uppercase tracking-wider text-white/70 mt-0.5">
                    {formato.replace('_', ' ')}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
