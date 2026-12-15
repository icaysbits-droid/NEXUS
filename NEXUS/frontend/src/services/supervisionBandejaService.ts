import { useSyncExternalStore } from 'react';
import type { CotizacionSupervision } from './supervisionService';

export type BandejaSupervision = 'POR_REVISAR' | 'POR_AUTORIZAR' | 'COMPLETAS';

export type ConteosBandeja = Record<BandejaSupervision, number>;

/** Orden en que se muestran las bandejas en el menú lateral. */
export const BANDEJAS_SUPERVISION: readonly BandejaSupervision[] = [
  'POR_REVISAR',
  'POR_AUTORIZAR',
  'COMPLETAS',
];

/**
 * Bandejas que ve cada rol. La ejecutiva solo revisa (nunca autoriza), así que no ve
 * "Por autorizar"; la Firma 2 (Autorizó) es exclusiva de la Jefa de Ventas / Admin.
 */
export function bandejasDisponibles(puedeAutorizar: boolean): readonly BandejaSupervision[] {
  return puedeAutorizar
    ? BANDEJAS_SUPERVISION
    : BANDEJAS_SUPERVISION.filter((bandeja) => bandeja !== 'POR_AUTORIZAR');
}

export const ETIQUETAS_BANDEJA: Record<BandejaSupervision, string> = {
  POR_REVISAR: 'Por revisar',
  POR_AUTORIZAR: 'Por autorizar',
  COMPLETAS: 'Completos',
};

const ESTATUS_COMERCIALES_SIN_BANDEJA = new Set(['RECHAZADA', 'VENCIDA']);
const ESTATUS_COMERCIALES_AUTORIZABLES = new Set(['PENDIENTE', 'BORRADOR']);
const ESTATUS_COMERCIALES_CON_DECISION = new Set(['APROBADA', 'RECHAZADA']);

const normalizar = (valor: string | null | undefined, porDefecto = ''): string =>
  (valor || porDefecto).trim().toUpperCase();

/**
 * Revisión cerrada: dictamen APROBADA y la Jefa ya decidió (autorizó o rechazó).
 * Misma regla que `SupervisionService.esDictamenCerrado` del backend (R11): el backend
 * responde 409 DICTAMEN_CERRADO si se intenta dictaminar o reasignar revisora.
 */
export function esDictamenCerrado(cot: CotizacionSupervision): boolean {
  const estSupervision = normalizar(cot.estatusSupervision, 'PENDIENTE_REVISION');
  if (estSupervision !== 'APROBADA') {
    return false;
  }
  return Boolean(cot.autorizadaPor) || ESTATUS_COMERCIALES_CON_DECISION.has(normalizar(cot.estatus));
}

/**
 * Bandeja operativa de una cotización. Devuelve `null` para las rechazadas o vencidas
 * sin revisión cerrada: no hay nada que revisar ni autorizar y siguen visibles en Cotizaciones.
 */
export function clasificarBandeja(cot: CotizacionSupervision): BandejaSupervision | null {
  if (esDictamenCerrado(cot)) {
    return 'COMPLETAS';
  }

  const estComercial = normalizar(cot.estatus);
  if (ESTATUS_COMERCIALES_SIN_BANDEJA.has(estComercial)) {
    return null;
  }

  if (normalizar(cot.estatusSupervision, 'PENDIENTE_REVISION') !== 'APROBADA') {
    return 'POR_REVISAR';
  }

  if (ESTATUS_COMERCIALES_AUTORIZABLES.has(estComercial)) {
    return 'POR_AUTORIZAR';
  }

  return null;
}

export function filtrarPorBandeja(
  lista: CotizacionSupervision[],
  bandeja: BandejaSupervision,
): CotizacionSupervision[] {
  return lista.filter((cot) => clasificarBandeja(cot) === bandeja);
}

export function contarPorBandeja(lista: CotizacionSupervision[]): ConteosBandeja {
  const conteos: ConteosBandeja = { POR_REVISAR: 0, POR_AUTORIZAR: 0, COMPLETAS: 0 };
  for (const cot of lista) {
    const bandeja = clasificarBandeja(cot);
    if (bandeja) {
      conteos[bandeja] += 1;
    }
  }
  return conteos;
}

/* ------------------------------------------------------------------------------------
 * Estado compartido (en memoria) entre el menú lateral y la página de Supervisión.
 * No se persiste en localStorage/sessionStorage; se reinicia al iniciar o cerrar sesión.
 * ---------------------------------------------------------------------------------- */

interface EstadoBandejaSupervision {
  bandeja: BandejaSupervision | null;
  conteos: ConteosBandeja | null;
}

let estado: EstadoBandejaSupervision = { bandeja: null, conteos: null };
const suscriptores = new Set<() => void>();

function emitirCambio(): void {
  suscriptores.forEach((notificar) => notificar());
}

function suscribir(notificar: () => void): () => void {
  suscriptores.add(notificar);
  return () => {
    suscriptores.delete(notificar);
  };
}

const conteosIguales = (a: ConteosBandeja | null, b: ConteosBandeja | null): boolean =>
  a === b ||
  (a !== null &&
    b !== null &&
    BANDEJAS_SUPERVISION.every((bandeja) => a[bandeja] === b[bandeja]));

export function seleccionarBandeja(bandeja: BandejaSupervision): void {
  if (estado.bandeja === bandeja) return;
  estado = { ...estado, bandeja };
  emitirCambio();
}

/** Publica los totales por bandeja (lista completa, sin el filtro del buscador). */
export function publicarConteos(conteos: ConteosBandeja): void {
  if (conteosIguales(estado.conteos, conteos)) return;
  estado = { ...estado, conteos: { ...conteos } };
  emitirCambio();
}

export function reiniciarBandejaSupervision(): void {
  if (estado.bandeja === null && estado.conteos === null) return;
  estado = { bandeja: null, conteos: null };
  emitirCambio();
}

const leerBandeja = (): BandejaSupervision | null => estado.bandeja;
const leerConteos = (): ConteosBandeja | null => estado.conteos;

/** Bandeja seleccionada; `null` mientras no se haya elegido ninguna. */
export function useBandejaSupervision(): BandejaSupervision | null {
  return useSyncExternalStore(suscribir, leerBandeja, leerBandeja);
}

/** Totales por bandeja; `null` hasta que la página de Supervisión cargue datos. */
export function useConteosBandeja(): ConteosBandeja | null {
  return useSyncExternalStore(suscribir, leerConteos, leerConteos);
}
