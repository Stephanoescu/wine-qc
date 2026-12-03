// ============================================================
// Datos de demostración de la sub-fase 2b: tres maceraciones armadas
// con las mismas funciones del flujo (contacto, controles, fin físico
// y evaluación), con fechas y horas de los hechos:
//  A · DEMO-004 → T-01, hace dos días: 08:00 a 14:10 = 370 min, Conforme.
//  B · DEMO-005 → T-02, ayer: 08:00 a 14:25 = 385 min, después del
//      máximo, con incidencia «Atraso» y evaluación pendiente (retener).
//  C · DEMO-006 → T-01, hoy: en contacto desde unas 3 h antes de cargar
//      la demostración (el reloj corre).
// Temperaturas, litros y referencias son ficticios («DEMO»).
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import { getElemento } from "@/lib/catalogos/almacen";
import type { Rol } from "@/lib/config/roles";
import { getMaceracion, guardarMaceracion, siguienteCodigoMaceracion } from "@/lib/maceracion/almacen";
import {
  agregarControl,
  proximoControl,
  registrarContacto,
  registrarEvaluacion,
  registrarFinFisico,
  type ContextoAccion,
  type ResultadoAccion,
} from "@/lib/maceracion/flujo";
import { entregasDelLote, maceracionNueva } from "@/lib/maceracion/reglas";
import { COMPROBACIONES } from "@/lib/maceracion/textos";
import { aISO, aMinutos, horario, sumarMinutos, textoFechaHora, type FechaHora } from "@/lib/maceracion/tiempo";
import { guardarAlertas, idAlerta, type AlertaMaceracion, type TipoAlerta } from "@/lib/maceracion/alertas";
import type { Maceracion, RespuestaComprobacion } from "@/lib/maceracion/tipos";
import { getMovimientos, guardarMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import { getIncidencias, guardarIncidencia, type FirmaHecho } from "@/lib/operacion/incidencias";
import { getPerfiles, usarPerfil } from "@/lib/operacion/perfiles";
import type { LoteV2 } from "@/lib/recepcion/tipos";
import { getRegistro } from "@/lib/trituracion/almacen";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { ID_PERFIL_DEMO } from "./datos-fase2";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

const MARCA = "DEMO — valores ficticios";

function usuario(id: string) {
  return getUsuarios().find((u) => u.id === id) ?? USUARIOS_POR_DEFECTO.find((u) => u.id === id)!;
}
function hecho(id: string, rol: Rol): FirmaHecho {
  return { nombre: usuario(id).nombre, rol, usuarioId: id };
}
function firma(id: string, rol: Rol, fecha: string): FirmaRol {
  return { nombre: usuario(id).nombre, rol, fecha, usuarioId: id };
}

export interface GuionMaceracion {
  id: string;
  lote: LoteV2;
  registroTrituracionId: string;
  tanqueId: string;
  /** Primer contacto (= entrega de Trituración). */
  inicio: FechaHora;
  litros: string;
  /** Minutos desde el inicio de cada control de temperatura y su lectura (°C). */
  controles: [number, string][];
  /** Si hay fin físico: minutos desde el inicio (decisión, inicio y fin de la separación) y litros de líquido. */
  separacion?: { decision: number; inicio: number; fin: number; liquidoL: string };
  evaluacion?: { resultado: "conforme" | "pendiente"; fundamento: string; disposicion: "continuar" | "retener"; responsable: string; seguimiento: string };
  pantalla: number;
}

/** Ficha con las pantallas 01 a 03 completas (preparación validada 20 min antes del contacto). */
function fichaPreparada(g: GuionMaceracion): Maceracion | string {
  const perfil = getPerfiles().find((p) => p.id === ID_PERFIL_DEMO);
  if (!perfil) return "Sin el perfil PM-001 DEMO";
  const r = getRegistro(g.registroTrituracionId);
  const vinculo = entregasDelLote(r, (id) => getElemento("tanques", id)?.codigo ?? id).find((v) => v.tanqueId === g.tanqueId);
  if (!vinculo) return `Sin la entrega de Trituración de ${g.lote.codigoLote}`;
  const tanque = getElemento("tanques", g.tanqueId);
  const prep = aISO(sumarMinutos(g.inicio, -20));
  const operario = hecho("demo-operario", "Operario/a");
  const base = maceracionNueva(operario, g.inicio.slice(0, 10), aISO(sumarMinutos(g.inicio, -60)));
  const respuestas: Partial<Record<(typeof COMPROBACIONES)[number]["clave"], RespuestaComprobacion[]>> = {};
  for (const c of COMPROBACIONES) respuestas[c.clave] = [{ id: `${g.id}-comp-${c.clave}`, respuesta: true, referencia: `Comprobado (${MARCA})`, hallazgo: "", por: operario, fecha: prep }];
  return {
    ...base,
    id: g.id,
    demo: true,
    pantalla: g.pantalla,
    creadoEn: aISO(sumarMinutos(g.inicio, -60)),
    identificacion: {
      ...base.identificacion,
      loteId: g.lote.id,
      codigoLote: g.lote.codigoLote,
      variedad: g.lote.variedad,
      entrega: vinculo,
      orden: `OP-${g.lote.codigoLote}`,
      productoId: "demo-producto-bbs",
      campaniaId: "demo-campania-2026",
      fechaConfirmada: true,
      tanqueId: g.tanqueId,
      tanqueConfirmado: true,
      ejecutorId: "demo-operario",
      identidadCoincide: true,
      contactoExistente: false,
    },
    parametros: {
      perfil: usarPerfil(perfil, aISO(sumarMinutos(g.inicio, -45))),
      limiteRealL: tanque?.limiteRealL ?? "",
      limiteRealFuente: tanque?.limiteRealFuente ?? "",
      contenidoExistenteL: "0",
      cargaPrevistaL: g.litros,
      soporteCarga: `Regla del tanque (${MARCA})`,
      reserva: { equipoId: "demo-equipo-sep01", receptorId: "demo-tanque-t05", personal: "Operario/a y relevo de Producción (DEMO)", confirmacion: firma("demo-produccion", "Producción/Planta", aISO(sumarMinutos(g.inicio, -40))) },
    },
    preparacion: {
      respuestas,
      termometroId: "demo-instr-tm01",
      relevoId: "demo-produccion",
      respaldoTemporizador: true,
      pruebasAlarma: [{ id: `${g.id}-alarma`, fecha: aISO(sumarMinutos(g.inicio, -25)), sonido: true, notificacion: "mostrada", recibido: true, por: operario }],
      validacion: { por: operario, fecha: prep },
    },
  };
}

/**
 * Alertas de una maceración DEMO ya terminada (como las habría emitido el
 * motor): prealerta y objetivo vistos y atendidos por el operario con
 * disponibilidad «Sí»; la hora máxima, si se superó, vista y cerrada al fin físico.
 */
function alertasDemo(m: Maceracion, g: GuionMaceracion): AlertaMaceracion[] {
  const h = horario(g.inicio, m.parametros.perfil?.valores ?? {});
  if (!h || !g.separacion) return [];
  const fin = sumarMinutos(g.inicio, g.separacion.fin);
  const op = hecho("demo-operario", "Operario/a");
  const r: AlertaMaceracion[] = [];
  const tipos: [TipoAlerta, FechaHora][] = [
    ["prealerta", h.prealerta],
    ["objetivo", h.objetivo],
    ["maximo", h.maximo],
  ];
  for (const [tipo, previsto] of tipos) {
    if ((aMinutos(previsto) ?? Infinity) > (aMinutos(fin) ?? 0)) continue;
    const a: AlertaMaceracion = {
      id: idAlerta(m.id, tipo, previsto),
      modulo: "maceracion",
      operacionId: m.id,
      codigo: m.codigo,
      codigoLote: m.identificacion.codigoLote,
      tanqueId: m.identificacion.tanqueId,
      tipo,
      previsto,
      emitida: { fecha: previsto, tardeMin: 0 },
      vista: { por: op, fecha: aISO(sumarMinutos(previsto, 1)) },
      demo: true,
    };
    if (tipo === "maximo") r.push({ ...a, cerrada: { motivo: `Fin físico registrado (${textoFechaHora(fin)})`, fecha: aISO(fin) } });
    else
      r.push({
        ...a,
        atendida: {
          por: op,
          fecha: aISO(sumarMinutos(previsto, 3)),
          responsable: op.nombre,
          equipo: tipo === "prealerta" ? true : null,
          receptor: tipo === "prealerta" ? true : null,
          personal: tipo === "prealerta" ? true : null,
          nota: tipo === "prealerta" ? `EQ-SEP-01, T-05 y personal confirmados (${MARCA})` : `Se espera la decisión de Enología para separar (${MARCA})`,
        },
      });
  }
  return r;
}

/** Arma la ficha siguiendo el flujo y la guarda con sus incidencias y movimientos. */
export function maceracionDemo(g: GuionMaceracion, hoy: string): Resultado & { creada?: boolean } {
  if (getMaceracion(g.id)) return { ok: true, creada: false };
  const f = fichaPreparada(g);
  if (typeof f === "string") return { ok: false, error: `Maceración DEMO: ${f}` };
  // Código MAC desde el inicio (los movimientos lo citan en su detalle).
  let m: Maceracion = { ...f, codigo: siguienteCodigoMaceracion() };
  const incidencias = getIncidencias();
  const nuevasInc: ResultadoAccion["incidencias"] = [];
  const nuevosMov: ResultadoAccion["movimientos"] = [];
  const ctx = (min: number, por: FirmaHecho): ContextoAccion => ({
    ahoraLocal: sumarMinutos(g.inicio, min),
    ahoraISO: aISO(sumarMinutos(g.inicio, min)),
    por,
    incidencias: [...incidencias, ...nuevasInc],
  });
  const aplicar = (r: ResultadoAccion) => {
    m = r.maceracion;
    nuevasInc.push(...r.incidencias);
    nuevosMov.push(...r.movimientos);
  };
  const operario = hecho("demo-operario", "Operario/a");
  const tm01 = getElemento("instrumentos", "demo-instr-tm01");
  try {
    m = {
      ...m,
      inicio: {
        ...m.inicio,
        primerContacto: g.inicio,
        fuente: "Registro de trituración",
        detalleFuente: m.identificacion.entrega?.tipo === "trituracion" ? m.identificacion.entrega.descripcion : "",
        inicioCarga: sumarMinutos(g.inicio, 5),
        finCarga: sumarMinutos(g.inicio, 30),
        cantidadRealL: g.litros,
        metodoMedicion: `Regla del tanque (${MARCA})`,
        cierreConfirmado: true,
      },
    };
    aplicar(registrarContacto(m, ctx(35, operario)));
    for (const [min, temp] of g.controles) {
      const previsto = proximoControl(m) ?? "";
      const datos = {
        previsto,
        real: sumarMinutos(g.inicio, min),
        temperaturaC: temp,
        punto: m.parametros.perfil?.valores.puntoMedicion ?? "",
        instrumento: tm01,
        condicion: "Sin anomalías",
        detalleCondicion: "",
        recontrolDe: "",
      };
      aplicar(agregarControl(m, datos, { ...ctx(min + 2, operario), hoy }));
    }
    if (g.separacion) {
      const s = g.separacion;
      const fin = sumarMinutos(g.inicio, s.fin);
      m = {
        ...m,
        separacion: {
          ...m.separacion,
          decision: {
            texto: "Separar según criterio aprobado",
            hora: sumarMinutos(g.inicio, s.decision),
            motivo: `Controles revisados; EQ-SEP-01 y T-05 disponibles (${MARCA})`,
            firma: firma("demo-enologia", "Enología", aISO(sumarMinutos(g.inicio, s.decision))),
          },
          equipoId: "demo-equipo-sep01",
          receptorId: "demo-tanque-t05",
          inicio: sumarMinutos(g.inicio, s.inicio),
          metodo: "Escurrido y prensado",
          fin,
          verificadorId: "demo-produccion",
          completa: true,
          liquidoL: s.liquidoL,
          fuenteLiquido: `Regla de T-05 (${MARCA})`,
          destinoSolidos: `Prensa y compostaje (${MARCA})`,
          responsableSolidos: usuario("demo-operario").nombre,
          limpieza: `LIM-025 (${MARCA})`,
        },
      };
      // Contenido del tanque a la hora del fin (sin movimientos posteriores).
      const hasta = aISO(fin);
      const contenido = contenidoTanque(g.tanqueId, getMovimientos().filter((x) => x.fecha <= hasta)).litros;
      const u = usuario("demo-operario");
      aplicar(
        registrarFinFisico(m, {
          ...ctx(s.fin + 10, operario),
          contenidoTanqueL: contenido,
          codigoTanque: getElemento("tanques", g.tanqueId)?.codigo ?? "",
          codigoReceptor: "T-05",
          usuario: { id: u.id, nombre: u.nombre, rol: "Operario/a" },
        }),
      );
      if (g.evaluacion) {
        const e = g.evaluacion;
        const cuando = aISO(sumarMinutos(g.inicio, s.fin + 30));
        m = registrarEvaluacion(
          m,
          { resultado: e.resultado, fundamento: e.fundamento, disposicion: e.disposicion, responsableSeguimiento: e.responsable, seguimiento: e.seguimiento, firma: firma("demo-calidad", "Calidad", cuando) },
          [...incidencias, ...nuevasInc],
          cuando,
        );
      }
    }
  } catch (e) {
    return { ok: false, error: `Maceración DEMO ${g.lote.codigoLote}: ${e instanceof Error ? e.message : String(e)}` };
  }
  const r = guardarMaceracion({ ...m, pantalla: g.pantalla }, m.separacion.registro?.fecha ?? m.inicio.registro?.fecha ?? new Date().toISOString());
  if (!r.ok) return r;
  for (const i of nuevasInc) {
    const x = guardarIncidencia(i);
    if (!x.ok) return x;
  }
  const mv = guardarMovimientos(nuevosMov);
  if (!mv.ok) return mv;
  const al = guardarAlertas(alertasDemo(r.maceracion!, g));
  return al.ok ? { ok: true, creada: true } : al;
}
