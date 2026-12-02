// ============================================================
// Datos de demostración de Trasiego (Fase 4, pantallas clave), con
// los números del boceto de la guía:
// - DEMO-010 en T-04 como inventario inicial verificado (ajuste DEMO de
//   Producción/Planta, fuente «Inventario inicial DEMO»): 4 900 L.
// - TRA-0001 (ayer), CERRADA: T-04 → T-06, 4 800 L programados, 50 % en
//   2 400 L; contador 1 200 → 3 600 → 5 970 L; real 4 770 L (−30 L);
//   42 min con una pausa por salpicadura al inicio (corregida y
//   verificada); cierre del receptor 2 min después. Calidad: Desviación
//   corregida, continuar; acidez volátil Pendiente (sin valor).
// Se arma con las mismas reglas del módulo.
// ============================================================
import type { Resultado } from "@/lib/almacen/local";
import type { Rol } from "@/lib/config/roles";
import { aISO, sumarMinutos, type FechaHora } from "@/lib/maceracion/tiempo";
import { getMovimientos, guardarMovimientos } from "@/lib/movimientos/almacen";
import { contenidoTanque } from "@/lib/movimientos/contenido";
import type { Movimiento } from "@/lib/movimientos/tipos";
import { agregarSeguimiento, cambiarEstadoIncidencia, getIncidencias, guardarIncidencia, type FirmaHecho, type Incidencia } from "@/lib/operacion/incidencias";
import type { LoteV2 } from "@/lib/recepcion/tipos";
import { getTrasiego, guardarTrasiego } from "@/lib/trasiego/almacen";
import { agregarAV, confirmarReanudacion, enviarACalidad, estadoDerivado, fichaNuevaTrasiego, registrarControl, registrarEvaluacionTra, registrarInicio } from "@/lib/trasiego/reglas";
import type { FichaTrasiego } from "@/lib/trasiego/tipos";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

const MARCA = "DEMO — valores ficticios";
export const ID_INVENTARIO_T04 = "demo-inv-t04-demo-010";

function usuario(id: string) {
  return getUsuarios().find((u) => u.id === id) ?? USUARIOS_POR_DEFECTO.find((u) => u.id === id)!;
}
const hecho = (id: string, rol: Rol): FirmaHecho => ({ nombre: usuario(id).nombre, rol, usuarioId: id });
const firma = (id: string, rol: Rol, fecha: string): FirmaRol => ({ nombre: usuario(id).nombre, rol, fecha, usuarioId: id });

/** Inventario inicial verificado de DEMO-010 en T-04 (4 900 L). */
export function inventarioT04(lote: LoteV2, fecha: FechaHora): Resultado & { creado?: boolean } {
  if (getMovimientos().some((m) => m.id === ID_INVENTARIO_T04)) return { ok: true, creado: false };
  const u = usuario("demo-produccion");
  const m: Movimiento = {
    id: ID_INVENTARIO_T04,
    tanqueId: "demo-tanque-t04",
    tipo: "ajuste",
    litros: 4900,
    lotes: [{ loteId: lote.id, codigoLote: lote.codigoLote }],
    origen: { modulo: "manual", detalle: "Inventario inicial verificado (DEMO)" },
    fuenteVolumen: "Inventario inicial DEMO",
    motivo: "Inventario inicial verificado de vino del lote DEMO-010 (DEMO)",
    usuario: { id: u.id, nombre: u.nombre, rol: "Producción/Planta" },
    fecha: aISO(fecha),
    demo: true,
  };
  return { ...guardarMovimientos([m]), creado: true };
}

/**
 * TRA-0002: T-06 → T-02 (1 000 L del vino de DEMO-010), con 01–04 listas y la
 * preparación validada, sin iniciar: para probar a mano las pantallas 05, 06 y 07.
 */
export function trasiegoDemoPendiente(lote: LoteV2, creado: FechaHora): Resultado & { creado?: boolean } {
  const id = "demo-tra-0002";
  if (getTrasiego(id)) return { ok: true, creado: false };
  const base = getTrasiego("demo-tra-0001");
  if (!base) return { ok: false, error: "Trasiego DEMO: falta TRA-0001" };
  const operario = hecho("demo-operario", "Operario/a");
  const disponible = contenidoTanque("demo-tanque-t06", getMovimientos()).litros;
  const f0 = fichaNuevaTrasiego(operario, aISO(creado));
  const f: FichaTrasiego = {
    ...f0,
    id,
    demo: true,
    creadoEn: aISO(creado),
    pantalla: 5,
    identificacion: { ...base.identificacion, orden: `OT-025 (${MARCA})`, registradoPor: operario },
    tanques: {
      ...base.tanques,
      origenId: "demo-tanque-t06",
      receptorId: "demo-tanque-t02",
      programadoL: "1000",
      disponibleOrigenL: String(disponible),
      limiteReceptorL: "8500",
      contenidoReceptorL: "0",
    },
    limpieza: { ...base.limpieza!, equipos: base.limpieza!.equipos.map((e) => (e.equipoId === "demo-tanque-t06" ? { ...e, equipoId: "demo-tanque-t02", nombre: "Receptor T-02", registro: `LIM-T02 (${MARCA})` } : e)) },
    montaje: base.montaje,
    validacion: { por: operario, fecha: aISO(sumarMinutos(creado, 10)) },
  };
  const g = guardarTrasiego({ ...f, estado: estadoDerivado(f) }, aISO(sumarMinutos(creado, 10)));
  return g.ok ? { ok: true, creado: true } : g;
}

/** TRA-0001 cerrada (inicio a las 10:00 del día indicado). */
export function trasiegoDemo(lote: LoteV2, inicio: FechaHora): Resultado & { creado?: boolean } {
  const id = "demo-tra-0001";
  if (getTrasiego(id)) return { ok: true, creado: false };
  const t = (min: number) => sumarMinutos(inicio, min);
  const iso = (min: number) => aISO(t(min));
  const operario = hecho("demo-operario", "Operario/a");
  const nuevas: Incidencia[] = [];
  const ctx = (min: number, por = operario) => ({ ahoraLocal: t(min), ahoraISO: iso(min), por, incidencias: [...getIncidencias(), ...nuevas] });
  const hasta = iso(-30);
  const disponible = contenidoTanque("demo-tanque-t04", getMovimientos().filter((m) => m.fecha <= hasta)).litros;
  let f: FichaTrasiego = fichaNuevaTrasiego(operario, iso(-30));
  f = {
    ...f,
    id,
    demo: true,
    creadoEn: iso(-30),
    identificacion: {
      ...f.identificacion,
      loteId: lote.id,
      codigoLote: lote.codigoLote,
      productoId: "demo-producto-bbs",
      orden: `OT-024 (${MARCA})`,
      ejecutorId: "demo-operario",
      identidadVerificada: true,
      puestoListo: true,
    },
    tanques: {
      origenId: "demo-tanque-t04",
      receptorId: "demo-tanque-t06",
      coincidenOrden: true,
      programadoL: "4800",
      disponibleOrigenL: String(disponible),
      limiteReceptorL: "4900",
      contenidoReceptorL: "0",
      fuenteInventario: "Movimientos de tanque (inventario de la app)",
      receptor: "vacio",
      loteReceptor: "",
      autorizacionCalidad: "",
      contadorId: "demo-instr-cnt01",
      contadorLegible: true,
    },
    limpieza: {
      equipos: [
        { equipoId: "demo-tanque-t06", nombre: "Receptor T-06", limpio: true, registro: `LIM-T06 (${MARCA})`, responsable: usuario("demo-operario").nombre, inspeccion: true },
        { equipoId: "demo-equipo-man02", nombre: "Manguera MAN-02", limpio: true, registro: "LIM-026 (DEMO)", responsable: usuario("demo-operario").nombre, inspeccion: true },
        { equipoId: "demo-equipo-bom02", nombre: "Bomba BOM-02", limpio: true, registro: "LIM-027 (DEMO)", responsable: usuario("demo-operario").nombre, inspeccion: true },
      ],
      tapaJuntas: true,
      venteos: true,
    },
    montaje: { mangueraId: "demo-equipo-man02", bombaId: "demo-equipo-bom02", rutaConexiones: true, entrada: "inferior", descargaFijada: true, sinAireacion: true },
    validacion: { por: operario, fecha: iso(-10) },
    transferencia: { ...f.transferencia, inicioReal: t(0), lecturaInicial: "1200" },
  };
  const todoSi = { descargaEstable: true, sinCaidaLibre: true, sinSalpicaduras: true, conexionesSinAnomalias: true };
  try {
    f = registrarInicio(f, ctx(0));
    // Inicio: salpicadura → incidencia y pausa; corrección, recontrol y reanudación.
    let r = registrarControl(f, { momento: "inicio", hora: t(1), lectura: "1215", respuestas: { ...todoSi, sinSalpicaduras: false } }, ctx(2));
    f = r.ficha;
    nuevas.push(...r.incidencias);
    const prod = hecho("demo-produccion", "Producción/Planta");
    let inc = r.incidencias[0];
    inc = agregarSeguimiento(inc, { tipo: "correccion", texto: `Descarga reubicada próxima al fondo y fijada al soporte (${MARCA})`, fotoIds: [], por: operario }, iso(4));
    inc = agregarSeguimiento(inc, { tipo: "recontrol", texto: `Recontrol a las ${t(6).slice(11)} con circulación controlada: sin salpicaduras (${MARCA})`, conforme: true, fotoIds: [], por: operario }, iso(6));
    inc = cambiarEstadoIncidencia(inc, "corregida_verificada", prod, "Corrección y recontrol conforme", iso(7));
    nuevas[0] = inc;
    r = registrarControl(f, { momento: "inicio", hora: t(6), lectura: "1220", respuestas: todoSi, recontrolDe: f.transferencia.controles[0].id }, ctx(6));
    f = r.ficha;
    f = confirmarReanudacion(f, { hora: t(7), autorizacion: `${usuario("demo-produccion").nombre} (Producción/Planta)`, verificacion: `Descarga reubicada y fijada; recontrol conforme (${MARCA})` }, ctx(7));
    f = registrarControl(f, { momento: "cincuenta", hora: t(24), lectura: "3600", respuestas: todoSi }, ctx(25)).ficha;
    f = registrarControl(f, { momento: "final_previo", hora: t(40), lectura: "5900", respuestas: todoSi }, ctx(40)).ficha;
    f = { ...f, transferencia: { ...f.transferencia, lecturaActual: "5900" } };
    f = {
      ...f,
      cierre: { ...f.cierre, finFlujo: t(42), lecturaFinal: "5970", ceseFlujo: true, cierreReceptor: t(44), receptorCerrado: true, origenProtegido: "si", motivoDiferencia: `Evitar arrastre de sedimento (${MARCA})` },
    };
    const u = usuario("demo-operario");
    const env = enviarACalidad(f, { ...ctx(50), usuario: { id: u.id, nombre: u.nombre, rol: "Operario/a" }, codigoOrigen: "T-04", codigoReceptor: "T-06" });
    f = env.ficha;
    const movs = env.movimientos;
    f = agregarAV(
      f,
      { estado: "pendiente", muestra: `AV-024 (${MARCA})`, tanqueId: "demo-tanque-t06", fechaHora: t(55), responsable: usuario("demo-laboratorio").nombre, solicitud: "", informe: "", metodo: "", laboratorio: "", fechaAnalisis: "", resultado: "", especificacion: "" },
      hecho("demo-laboratorio", "Laboratorio"),
      iso(55),
    );
    f = registrarEvaluacionTra(
      f,
      {
        resultado: "desviacion_corregida",
        fundamento: `Salpicadura al inicio corregida y verificada (descarga reubicada y fijada); recontrol documentado. Diferencia de −30 L justificada (${MARCA}).`,
        evidencia: `Recontrol de las ${t(6).slice(11)} e incidencia corregida y verificada`,
        disposicion: "continuar",
        destino: `T-06 · estabilización (${MARCA})`,
        responsable: "",
        proximaRevision: "",
        firma: firma("demo-calidad", "Calidad", iso(90)),
      },
      nuevas,
      true,
    );
    f = { ...f, pantalla: 7, estado: estadoDerivado(f) };
    const g = guardarTrasiego(f, iso(90));
    if (!g.ok) return g;
    for (const i of nuevas) {
      const x = guardarIncidencia(i);
      if (!x.ok) return x;
    }
    return { ...guardarMovimientos(movs), creado: true };
  } catch (e) {
    return { ok: false, error: `Trasiego DEMO: ${e instanceof Error ? e.message : String(e)}` };
  }
}
