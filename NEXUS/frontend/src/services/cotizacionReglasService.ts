export type NivelAvisoInvalidacion = 'ninguno' | 'supervision' | 'autorizacion';

export interface ResultadoAvisoInvalidacion {
  requiereConfirmacion: boolean;
  nivel: NivelAvisoInvalidacion;
  titulo: string;
  mensaje: string;
  detalle: string;
}

const SIN_AVISO: ResultadoAvisoInvalidacion = {
  requiereConfirmacion: false,
  nivel: 'ninguno',
  titulo: '',
  mensaje: '',
  detalle: '',
};

/**
 * Determina si los cambios propuestos invalidarán la autorización (Firma 2, Autorizó) o la revisión cruzada (Revisó).
 * Pasar únicamente el estatus a VENCIDA sin modificar contenido no invalida firmas.
 */
export function requiereAvisoInvalidacion(
  cotizacion: Record<string, unknown> | null | undefined,
  cambios: Record<string, unknown> | null | undefined,
): ResultadoAvisoInvalidacion {
  if (!cotizacion || !cambios) return SIN_AVISO;

  const camposCambiados = Object.keys(cambios).filter((key) => {
    const nuevoValor = cambios[key];
    if (nuevoValor === undefined) return false;
    return nuevoValor !== cotizacion[key];
  });

  if (camposCambiados.length === 0) return SIN_AVISO;

  if (
    camposCambiados.length === 1 &&
    camposCambiados[0] === 'estatus' &&
    cambios.estatus === 'VENCIDA'
  ) {
    return SIN_AVISO;
  }

  if (cotizacion.autorizadaPor) {
    return {
      requiereConfirmacion: true,
      nivel: 'autorizacion',
      titulo: 'Cotización ya autorizada',
      mensaje:
        'Esta cotización ya cuenta con autorización (Firma 2). Al guardar cambios en su contenido, se invalidarán la autorización y la revisión previa, y regresará a estatus PENDIENTE.',
      detalle: 'Deberá ser revisada y autorizada nuevamente antes de emitir el PDF oficial.',
    };
  }

  if (cotizacion.supervisadaPor) {
    return {
      requiereConfirmacion: true,
      nivel: 'supervision',
      titulo: 'Cotización ya revisada',
      mensaje:
        'Esta cotización ya fue revisada. Al guardar cambios en su contenido, se invalidará la revisión y tendrá que revisarse de nuevo.',
      detalle: '',
    };
  }

  return SIN_AVISO;
}
