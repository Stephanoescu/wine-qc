// ============================================================
// Datos de demostración de la Fase 2: perfil PM-001 v1 aprobado.
// Tiempos y márgenes del ejemplo de la guía (5 h 45 / 6 h / 6 h 15;
// separación 30 min; margen 15 min) y temperatura, frecuencia y punto
// FICTICIOS. Todo marcado «DEMO — valores ficticios».
// ============================================================
import { getPerfiles, guardarPerfiles, type PerfilParametros } from "@/lib/operacion/perfiles";
import { USUARIOS_POR_DEFECTO, getUsuarios } from "./usuarios";

export const ID_PERFIL_DEMO = "demo-perfil-pm001";

/** `vigenteDesde`: fecha desde la que rige (antes de las maceraciones DEMO). */
export function perfilMaceracionDemo(ahora: string, vigenteDesde = ahora.slice(0, 10)): "creado" | "ya_estaba" | "omitido" {
  const todos = getPerfiles();
  if (todos.some((p) => p.id === ID_PERFIL_DEMO)) return "ya_estaba";
  // No se mezcla con perfiles de maceración reales.
  if (todos.some((p) => p.tipo === "maceracion")) return "omitido";
  const eno = getUsuarios().find((u) => u.id === "demo-enologia") ?? USUARIOS_POR_DEFECTO.find((u) => u.id === "demo-enologia")!;
  const firma = { nombre: eno.nombre, rol: "Enología" as const, fecha: ahora, usuarioId: eno.id };
  const p: PerfilParametros = {
    id: ID_PERFIL_DEMO,
    tipo: "maceracion",
    codigo: "PM-001",
    version: 1,
    estado: "aprobado",
    alcance: { variedad: "Borgoña Blanca", productoId: "demo-producto-bbs", etapa: "Maceración (DEMO)" },
    valores: {
      condicion: "Uva sana triturada (DEMO — valores ficticios)",
      tiempoMinimo: "345",
      tiempoObjetivo: "360",
      tiempoMaximo: "375",
      temperaturaMin: "10",
      temperaturaMax: "16",
      frecuenciaControl: "60",
      puntoMedicion: "P-01 (DEMO — valores ficticios)",
      metodoMedicion: "Termómetro verificado del catálogo (DEMO)",
      separacionPrevista: "30",
      margenPreparacion: "15",
      criterio: "Separar según perfil; Enología decide según controles y disponibilidad (DEMO)",
    },
    fundamento: "DEMO — valores ficticios. Tiempos, separación y margen tomados del ejemplo de la guía; temperatura, frecuencia y punto inventados para la demostración.",
    vigenteDesde,
    vigenteHasta: "",
    creadoPor: firma,
    creadoEn: ahora,
    updatedAt: ahora,
    aprobacion: firma,
    demo: true,
  };
  guardarPerfiles([...todos, p]);
  return "creado";
}
