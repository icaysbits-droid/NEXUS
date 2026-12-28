/**
 * Formato seguro de las respuestas del asistente IA (Toñito).
 *
 * Gemini responde en Markdown sencillo (negritas, viñetas, listas numeradas, títulos).
 * Aquí se convierte ese texto en bloques de datos que el template pinta con elementos de React:
 * nunca se genera HTML ni se usa `dangerouslySetInnerHTML`, así que cualquier etiqueta que venga
 * en la respuesta se muestra como texto.
 */

export interface SegmentoTextoAsistente {
  texto: string;
  negrita: boolean;
}

/** Un renglón ya dividido en segmentos normales y en negrita. */
export type LineaTextoAsistente = SegmentoTextoAsistente[];

export interface ElementoListaAsistente {
  segmentos: LineaTextoAsistente;
  /** 0 = viñeta principal; 1 = viñeta anidada (renglón con sangría). */
  nivel: 0 | 1;
  /** Número escrito en la respuesta (solo listas numeradas): se respeta aunque haya viñetas anidadas. */
  numero?: number;
}

export type BloqueRespuestaAsistente =
  | { tipo: 'parrafo'; lineas: LineaTextoAsistente[] }
  | { tipo: 'titulo'; segmentos: LineaTextoAsistente }
  | { tipo: 'lista'; ordenada: false; elementos: ElementoListaAsistente[] }
  | { tipo: 'lista'; ordenada: true; inicio: number; elementos: ElementoListaAsistente[] };

const RE_SEPARADOR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const RE_TITULO = /^\s{0,3}#{1,6}\s+(.*?)\s*#*\s*$/;
const RE_VINETA = /^(\s*)[-*•]\s+(.*)$/;
const RE_NUMERADA = /^(\s*)(\d{1,3})[.)]\s+(.*)$/;
const RE_NEGRITA = /\*\*(.+?)\*\*|__(.+?)__/g;

/** Divide un renglón en segmentos normales y en negrita (`**texto**` o `__texto__`). */
export function segmentarNegritas(linea: string): LineaTextoAsistente {
  const segmentos: LineaTextoAsistente = [];
  let ultimo = 0;
  for (const coincidencia of linea.matchAll(RE_NEGRITA)) {
    const inicio = coincidencia.index ?? 0;
    if (inicio > ultimo) segmentos.push({ texto: linea.slice(ultimo, inicio), negrita: false });
    segmentos.push({ texto: coincidencia[1] ?? coincidencia[2] ?? '', negrita: true });
    ultimo = inicio + coincidencia[0].length;
  }
  if (ultimo < linea.length) segmentos.push({ texto: linea.slice(ultimo), negrita: false });
  return segmentos;
}

const nivelPorSangria = (sangria: string): 0 | 1 => (sangria.replace(/\t/g, '  ').length >= 2 ? 1 : 0);

/** Convierte la respuesta en bloques: párrafos, títulos y listas (con viñetas o numeradas). */
export function parsearRespuestaAsistente(texto: string): BloqueRespuestaAsistente[] {
  const bloques: BloqueRespuestaAsistente[] = [];
  let actual: BloqueRespuestaAsistente | null = null;

  const cerrar = () => {
    if (actual) bloques.push(actual);
    actual = null;
  };

  for (const renglon of (texto ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (!renglon.trim() || RE_SEPARADOR.test(renglon)) {
      cerrar();
      continue;
    }

    const titulo = RE_TITULO.exec(renglon);
    if (titulo) {
      cerrar();
      bloques.push({ tipo: 'titulo', segmentos: segmentarNegritas(titulo[1]) });
      continue;
    }

    const vineta = RE_VINETA.exec(renglon);
    if (vineta) {
      const elemento: ElementoListaAsistente = {
        segmentos: segmentarNegritas(vineta[2]),
        nivel: nivelPorSangria(vineta[1]),
      };
      const enLista: BloqueRespuestaAsistente | null = actual;
      if (enLista && enLista.tipo === 'lista' && (!enLista.ordenada || elemento.nivel === 1)) {
        enLista.elementos.push(elemento);
      } else {
        cerrar();
        actual = { tipo: 'lista', ordenada: false, elementos: [elemento] };
      }
      continue;
    }

    const numerada = RE_NUMERADA.exec(renglon);
    if (numerada) {
      const elemento: ElementoListaAsistente = {
        segmentos: segmentarNegritas(numerada[3]),
        nivel: nivelPorSangria(numerada[1]),
        numero: Number(numerada[2]),
      };
      const enLista: BloqueRespuestaAsistente | null = actual;
      if (enLista && enLista.tipo === 'lista' && (enLista.ordenada || elemento.nivel === 1)) {
        enLista.elementos.push(elemento);
      } else {
        cerrar();
        actual = { tipo: 'lista', ordenada: true, inicio: Number(numerada[2]), elementos: [elemento] };
      }
      continue;
    }

    const linea = segmentarNegritas(renglon.trim());
    const enParrafo: BloqueRespuestaAsistente | null = actual;
    if (enParrafo && enParrafo.tipo === 'parrafo') {
      enParrafo.lineas.push(linea);
    } else {
      cerrar();
      actual = { tipo: 'parrafo', lineas: [linea] };
    }
  }
  cerrar();
  return bloques;
}
