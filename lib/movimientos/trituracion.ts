// ============================================================
// Movimientos generados por Trituración (paso 6, entrega a un tanque
// del catálogo). Se generan al CERRAR el registro y se ajustan si
// después se edita el informe: nunca se duplican (un movimiento por
// entrega) y los reemplazados quedan anulados con su motivo.
// ============================================================
import { litros } from "@/lib/catalogos/reglas";
import type { RegistroTrituracion } from "@/lib/trituracion/tipos";
import { getMovimientos, guardarMovimientos } from "./almacen";
import type { Movimiento, UsuarioMovimiento } from "./tipos";

interface Deseado {
  referenciaId: string;
  tanqueId: string;
  litros: number;
  fuente: string;
  hora: string;
  detalle: string;
}

/** Entregas del registro que deben tener su movimiento de entrada. */
export function entregasATanque(r: RegistroTrituracion): Deseado[] {
  if (r.estado === "EN_CURSO") return [];
  return r.entrega.entregas
    .filter((e) => e.tanqueId)
    .map((e) => ({
      referenciaId: e.id,
      tanqueId: e.tanqueId!,
      litros: litros(e.litros ?? "") ?? 0,
      fuente: (e.fuenteVolumen ?? "").trim(),
      hora: e.hora,
      detalle: `Entrega de Trituración · tanda ${e.tanda} · grupo ${e.grupo} · ${e.kg} kg`,
    }))
    .filter((d) => d.litros > 0);
}

const igual = (m: Movimiento, d: Deseado) => m.tanqueId === d.tanqueId && m.litros === d.litros && (m.fuenteVolumen ?? "") === d.fuente && (m.horaHecho ?? "") === d.hora;

/** Qué crear y qué anular para que los movimientos coincidan con las entregas del registro. */
export function planMovimientosTrituracion(
  r: RegistroTrituracion,
  existentes: Movimiento[],
  usuario: UsuarioMovimiento,
  ahora: string,
  motivo: string,
): { crear: Movimiento[]; anular: Movimiento[] } {
  const propios = existentes.filter((m) => m.origen.modulo === "trituracion" && m.origen.operacionId === r.id);
  const activos = propios.filter((m) => !m.anulado);
  const ids = new Set(existentes.map((m) => m.id));
  const crear: Movimiento[] = [];
  const anular: Movimiento[] = [];
  const anulacion = { motivo, por: usuario.nombre, rol: usuario.rol, ...(usuario.id ? { usuarioId: usuario.id } : {}), fecha: ahora };
  const deseados = entregasATanque(r);

  for (const d of deseados) {
    const actual = activos.find((m) => m.origen.referenciaId === d.referenciaId);
    if (actual && igual(actual, d)) continue;
    if (actual) anular.push({ ...actual, anulado: anulacion });
    let id = `trit-${r.id}-${d.referenciaId}`;
    for (let n = 2; ids.has(id); n++) id = `trit-${r.id}-${d.referenciaId}-${n}`;
    ids.add(id);
    crear.push({
      id,
      tanqueId: d.tanqueId,
      tipo: "entrada",
      litros: d.litros,
      lotes: [{ loteId: r.loteId, codigoLote: r.codigoLote }],
      origen: { modulo: "trituracion", operacionId: r.id, referenciaId: d.referenciaId, detalle: d.detalle },
      horaHecho: d.hora,
      fuenteVolumen: d.fuente,
      usuario,
      fecha: ahora,
      ...(r.demo ? { demo: true } : {}),
    });
  }
  for (const m of activos) {
    if (!deseados.some((d) => d.referenciaId === m.origen.referenciaId)) anular.push({ ...m, anulado: anulacion });
  }
  return { crear, anular };
}

/** Aplica el plan en el almacén. */
export function sincronizarMovimientosTrituracion(r: RegistroTrituracion, usuario: UsuarioMovimiento, ahora: string, motivo: string): { creados: number; anulados: number } {
  const { crear, anular } = planMovimientosTrituracion(r, getMovimientos(), usuario, ahora, motivo);
  guardarMovimientos([...anular, ...crear]);
  return { creados: crear.length, anulados: anular.length };
}

/** Al eliminar un registro de Trituración, sus movimientos quedan anulados. */
export function anularMovimientosDeRegistro(registroId: string, usuario: UsuarioMovimiento, ahora: string, motivo: string): number {
  const a = getMovimientos()
    .filter((m) => m.origen.modulo === "trituracion" && m.origen.operacionId === registroId && !m.anulado)
    .map((m) => ({ ...m, anulado: { motivo, por: usuario.nombre, rol: usuario.rol, ...(usuario.id ? { usuarioId: usuario.id } : {}), fecha: ahora } }));
  guardarMovimientos(a);
  return a.length;
}
