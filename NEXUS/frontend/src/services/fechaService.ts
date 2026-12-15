const REGEX_FECHA_SOLO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Parsea fechas calendario YYYY-MM-DD como fecha local sin desplazamiento UTC.
 * Para marcas de tiempo completas (ISO con hora), conserva el parseo estándar.
 */
export function parsearFechaLocal(valor: string | Date | null | undefined): Date | null {
  if (!valor) return null;
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? null : valor;
  }

  const texto = String(valor).trim();
  if (!texto) return null;

  const matchSoloFecha = REGEX_FECHA_SOLO.exec(texto);
  if (matchSoloFecha) {
    const anio = Number(matchSoloFecha[1]);
    const mes = Number(matchSoloFecha[2]) - 1;
    const dia = Number(matchSoloFecha[3]);
    const fecha = new Date(anio, mes, dia);
    if (
      fecha.getFullYear() !== anio ||
      fecha.getMonth() !== mes ||
      fecha.getDate() !== dia
    ) {
      return null;
    }
    return fecha;
  }

  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/**
 * Formatea una fecha calendario o marca de tiempo en es-MX sin desfase por UTC.
 */
export function formatearFecha(
  valor: string | Date | null | undefined,
  opciones: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  },
  fallback = '—',
): string {
  const fecha = parsearFechaLocal(valor);
  if (!fecha) return fallback;
  return fecha.toLocaleDateString('es-MX', opciones);
}

/**
 * Formatea fecha y hora en zona horaria local (es-MX).
 */
export function formatearFechaHora(
  valor: string | Date | null | undefined,
  fallback = '—',
): string {
  const fecha = parsearFechaLocal(valor);
  if (!fecha) return fallback;
  return fecha.toLocaleString('es-MX', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Devuelve la fecha local actual en formato YYYY-MM-DD.
 */
export function obtenerFechaHoyIsoLocal(): string {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, '0');
  const dia = String(ahora.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}
