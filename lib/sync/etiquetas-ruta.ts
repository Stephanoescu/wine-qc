// ============================================================
// Nombre legible de un campo (ruta) y de su valor, para la pantalla
// de conflictos. Funciones puras.
// ============================================================
import { leer, type Ruta } from "./diferencias";

const NOMBRES: Record<string, string> = {
  // generales
  estado: "Estado",
  paso: "Paso",
  checks: "Lista de verificación",
  bitacora: "Bitácora",
  historial: "Historial",
  updatedAt: "Última actualización",
  fecha: "Fecha",
  hora: "Hora",
  nombre: "Nombre",
  rol: "Rol",
  usuarioId: "Cuenta",
  pendiente: "Pendiente de firma",
  motivo: "Motivo",
  destino: "Destino",
  texto: "Texto",
  kg: "kg",
  fotoIds: "Fotos",
  // Recepción
  codigoLote: "Código de lote",
  proveedor: "Proveedor",
  origen: "Origen",
  variedad: "Variedad",
  numJabas: "Número de jabas",
  carga: "Carga",
  observaciones: "Observaciones",
  pesado: "Pesado",
  jabas: "Jaba",
  tara: "Tara",
  pesoLleno: "Peso lleno",
  muestreo: "Muestreo",
  cajas: "Inspección de cajas",
  parametros: "Parámetro",
  brix: "°Brix",
  ph: "pH",
  rondas: "Rondas",
  acidez: "Acidez",
  valor: "Valor",
  disposicion: "Disposición",
  enologia: "Enología",
  responsable: "Responsable",
  pesoDisponible: "Peso disponible",
  // Trituración
  recepcion: "Registro A",
  recibe: "Recibe",
  entregadoPor: "Entregado por",
  horaEntrega: "Hora de entrega",
  despalillado: "Despalillado",
  incidencias: "Incidencia",
  salida: "Salida",
  controles: "Control",
  verificaProduccion: "Producción verifica",
  tandas: "Tanda",
  grupos: "Grupo",
  recipientes: "Recipiente",
  brutoKg: "Bruto (kg)",
  taraKg: "Tara (kg)",
  fracciones: "Fracción",
  proceso: "Grupo",
  gap: "Gap",
  aplicadoMm: "Gap aplicado (mm)",
  mantenimiento: "Mantenimiento",
  kgTriturados: "kg triturados",
  inicio: "Inicio",
  fin: "Fin",
  retenciones: "Retención",
  conformidadProduccion: "Conformidad de Producción",
  firma: "Firma",
  decision: "Decisión",
  entrega: "Entrega",
  entregas: "Entrega",
  limpieza: "Limpieza",
  cierre: "Cierre",
  disposicionPorciones: "Disposición de porciones",
  // Registro D
  gapInicial: "Gap inicial",
  intentos: "Intento",
};

/** «Tanda N° 2 › Grupo M › Retención 1 › kg» */
export function etiquetaRuta(ruta: Ruta, ...versiones: unknown[]): string {
  const partes: string[] = [];
  for (let i = 0; i < ruta.length; i++) {
    const seg = ruta[i];
    if (seg.startsWith("#n")) {
      const ultimo = partes.pop() ?? "";
      partes.push(`${ultimo} N° ${seg.slice(2)}`.trim());
      continue;
    }
    if (seg.startsWith("#")) {
      // Elemento con id: su posición en la lista (en la versión que lo tenga).
      const padre = ruta.slice(0, i);
      let pos = 0;
      for (const v of versiones) {
        const lista = leer(v, padre);
        if (Array.isArray(lista)) {
          const k = lista.findIndex((e) => typeof e === "object" && e !== null && `#${(e as { id?: string }).id}` === seg);
          if (k >= 0) {
            pos = k + 1;
            break;
          }
        }
      }
      const ultimo = partes.pop() ?? "";
      partes.push(pos ? `${ultimo} ${pos}` : `${ultimo} (nuevo)`);
      continue;
    }
    partes.push(NOMBRES[seg] ?? (/^[GMP]$/.test(seg) ? seg : seg));
  }
  return partes.join(" › ") || "Registro completo";
}

/** Valor corto y legible. */
export function textoValor(v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v === "boolean") return v ? "Sí" : "No";
  if (typeof v === "number") return String(v).replace(".", ",");
  if (typeof v === "string") {
    if (/^\d{4}-\d{2}-\d{2}T/.test(v)) {
      const d = new Date(v);
      if (!Number.isNaN(d.getTime())) return d.toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short", timeZone: "America/Lima" });
    }
    return v;
  }
  if (Array.isArray(v)) return v.length === 0 ? "(vacío)" : `${v.length} elemento(s)`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.nombre === "string") return o.nombre || (o.pendiente ? "Pendiente de firma" : "—");
    return "(datos)";
  }
  return String(v);
}
