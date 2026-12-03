// ============================================================
// Estado y navegación del asistente de Dosificación (pantallas 1–14).
// Separado de reglas.ts para que las reglas de las pantallas 10–14
// (ejecucion.ts y cierre.ts) puedan usar reglas.ts sin ciclos.
// ============================================================
import { cierreDe, faltantesPantalla13, posteriorDe, rutaSinCorreccion } from "./cierre";
import {
  conciliacionVigente,
  faltantesPantalla11,
  faltantesPantalla12,
  incorporacionDe,
  mezclaCompleta,
  mezclaPendienteEvaluacion,
  pesajeDe,
} from "./ejecucion";
import { faltantesPantalla2, faltantesPantalla3 } from "./muestreo";
import { autorizacionVigente, faltantesAnalisis, faltantesPantalla1, revisionVigente, ultimaDecision } from "./reglas";
import type { EstadoDosificacion, FichaDosificacion } from "./tipos";

export function estadoDerivado(f: FichaDosificacion): EstadoDosificacion {
  if (cierreDe(f).firma) return "cerrada";
  const d = ultimaDecision(f);
  if (d?.tipo === "sin_correccion") return "sin_correccion";
  const post = posteriorDe(f);
  if (post.decision) return post.decision.tipo === "continuar" ? "continuacion_autorizada" : "retenida";
  if (post.muestreo) return "control_posterior";
  if (mezclaPendienteEvaluacion(f)) return "mezcla_pendiente_evaluacion";
  if (mezclaCompleta(f)) return "mezcla_registrada";
  const inc = incorporacionDe(f);
  if (inc.fin) return conciliacionVigente(f) ? "incorporada" : "conciliacion_pendiente";
  if (inc.inicio) return "en_incorporacion";
  if (pesajeDe(f).lista) return "preparacion_lista";
  if (autorizacionVigente(f)) return "orden_autorizada";
  if (revisionVigente(f)) return "orden_revisada";
  if (f.orden.envio) return "orden_en_revision";
  if (f.seleccion) return "dosis_seleccionada";
  if (d) return ({ ensayo: "ensayo_autorizado", otro_tratamiento: "otro_tratamiento", pendiente: "evaluacion_pendiente" } as const)[d.tipo];
  return f.analisis.length ? "en_analisis" : "borrador";
}

/** Pantallas «No aplica» por la ruta (Sin corrección: ensayo, preparación e incorporación). */
export function pantallasNoAplica(f: FichaDosificacion): number[] {
  return rutaSinCorreccion(f) ? [6, 7, 8, 9, 10, 11, 12, 13] : [];
}

/** Última pantalla a la que se puede llegar con lo registrado. */
export function pantallaMaxima(f: FichaDosificacion): number {
  if (faltantesPantalla1(f).length) return 1;
  if (faltantesPantalla2(f).length) return 2;
  if (faltantesPantalla3(f).length) return 3;
  if (faltantesAnalisis(f).length) return 4;
  const d = ultimaDecision(f);
  if (!d || d.tipo === "pendiente" || d.tipo === "otro_tratamiento") return 5;
  if (d.tipo === "sin_correccion") return 14;
  if (!f.solucion?.preparada) return 6;
  if (!f.ensayo?.finalizado) return 7;
  if (!f.seleccion) return 8;
  if (!autorizacionVigente(f)) return 9;
  if (!pesajeDe(f).lista) return 10;
  if (faltantesPantalla11(f).length) return 11;
  if (faltantesPantalla12(f).length) return 12;
  if (faltantesPantalla13(f).length) return 13;
  return 14;
}

/** Operación cerrada (o desviada a otro tratamiento): no bloquea una operación nueva del tanque. */
export function operacionTerminada(f: FichaDosificacion): boolean {
  return !!cierreDe(f).firma || ultimaDecision(f)?.tipo === "otro_tratamiento";
}
