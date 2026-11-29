// ============================================================
// Validación de un guardado en el servidor (funciones puras).
// - Cada firma nueva o cambiada debe ser del usuario de la sesión o de
//   una cuenta verificada con «Firmar con otra cuenta», con un rol que
//   esa persona tenga y que la firma acepte. El nombre lo pone el servidor.
// - Una firma «pendiente» solo se acepta donde la regla lo permite.
// - Las firmas antiguas (sin usuario) se aceptan mientras no cambien.
// - Bitácora e historial solo crecen.
// ============================================================
import { FIRMAS, type ReglaFirma } from "@/lib/config/permisos";
import { esRolUsuario, type RolUsuario } from "@/lib/config/roles";
import { FIRMAS_DE, SOLO_CRECEN, type Coleccion, type UbicacionFirma } from "./colecciones";
import { igual } from "./diferencias";

export interface Firmante {
  id: string;
  nombre: string;
  roles: RolUsuario[];
}

type Obj = Record<string, unknown>;
const esObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);

function claveElemento(x: unknown, i: number): string {
  if (esObj(x) && typeof x.id === "string") return `#${x.id}`;
  if (esObj(x) && typeof x.numero === "number") return `#n${x.numero}`;
  return String(i);
}

/** Objetos que calzan con la ruta: [ruta concreta, objeto]. */
export function buscar(doc: unknown, ruta: string): [string, Obj][] {
  const segs = ruta ? ruta.split(".") : [];
  const out: [string, Obj][] = [];
  const ir = (x: unknown, i: number, concreta: string) => {
    if (i === segs.length) {
      if (esObj(x)) out.push([concreta, x]);
      return;
    }
    const s = segs[i];
    if (s === "*") {
      if (Array.isArray(x)) x.forEach((e, k) => ir(e, i + 1, `${concreta}/${claveElemento(e, k)}`));
      else if (esObj(x)) for (const [k, v] of Object.entries(x)) ir(v, i + 1, `${concreta}/${k}`);
      return;
    }
    if (esObj(x)) ir(x[s], i + 1, `${concreta}/${s}`);
  };
  ir(doc, 0, "");
  return out;
}

function escribirEn(doc: unknown, ruta: string, concreta: string, cambios: Obj): void {
  // `concreta` identifica el objeto encontrado con `buscar`; se vuelve a buscar y se muta.
  for (const [c, o] of buscar(doc, ruta)) if (c === concreta) Object.assign(o, cambios);
}

export interface ContextoValidacion {
  coleccion: Coleccion;
  antes: unknown | null;
  despues: unknown;
  usuario: Firmante;
  /** Cuentas verificadas con «Firmar con otra cuenta» (por id). */
  cofirmantes: Map<string, Firmante>;
  /** Firmas aprobadas de la tabla de gaps (para validar las copias): id de versión → firma. */
  aprobacionesGaps?: Map<string, Obj>;
  ahora: string;
}

export type ResultadoValidacion = { ok: true; datos: unknown } | { ok: false; error: string };

/** Para comparar entradas anteriores sin depender del nombre mostrado ni de tokens. */
function sinPor(x: unknown): unknown {
  if (!esObj(x)) return x;
  const { por: _por, token: _token, usuarioId: _id, ...resto } = x;
  void _por;
  void _token;
  void _id;
  return resto;
}

const MARGEN_FUTURO_MS = 5 * 60 * 1000;

function textoRegla(u: UbicacionFirma): string {
  return u.tipo === "copia" ? "Copia de la aprobación" : FIRMAS[u.tipo].etiqueta;
}

/** Valida y devuelve el registro saneado (nombres del servidor, sin tokens). */
export function validarGuardado(ctx: ContextoValidacion): ResultadoValidacion {
  const datos = structuredClone(ctx.despues) as Obj;
  if (!esObj(datos)) return { ok: false, error: "Registro inválido" };
  const antes = esObj(ctx.antes) ? ctx.antes : null;

  for (const lista of SOLO_CRECEN[ctx.coleccion]) {
    const a = antes && Array.isArray(antes[lista]) ? (antes[lista] as unknown[]) : [];
    const d = Array.isArray(datos[lista]) ? (datos[lista] as unknown[]) : [];
    if (d.length < a.length || a.some((x, i) => !igual(sinPor(x), sinPor(d[i])))) {
      return { ok: false, error: `La ${lista === "bitacora" ? "bitácora" : "historia"} del registro no se puede modificar ni borrar` };
    }
    // Las entradas anteriores quedan exactamente como estaban guardadas.
    if (a.length) datos[lista] = [...structuredClone(a), ...d.slice(a.length)];
  }

  for (const u of FIRMAS_DE[ctx.coleccion]) {
    const k: { nombre: string; rol: string; id: string; fecha?: string } = u.claves ?? { nombre: "nombre", rol: "rol", id: "usuarioId" };
    const previas = new Map(antes ? buscar(antes, u.ruta) : []);
    for (const [concreta, f] of buscar(datos, u.ruta)) {
      const nombre = typeof f[k.nombre] === "string" ? (f[k.nombre] as string).trim() : "";
      const token = f.token;
      if ("token" in f) delete f.token;
      const p = previas.get(concreta);
      const kf = k.fecha ?? "fecha";
      const mismo = (campo: string) => !campo || igual(p?.[campo] ?? "", f[campo] ?? "");
      const sinCambio = p && mismo(k.nombre) && mismo(k.rol) && mismo(k.id) && !!p.pendiente === !!f.pendiente;
      if (sinCambio && (mismo(kf) || !p?.[kf])) {
        // Solo se completó la fecha al confirmar, o nada cambió.
        if (kf && !mismo(kf) && typeof f[kf] === "string" && Date.parse(f[kf] as string) > Date.parse(ctx.ahora) + MARGEN_FUTURO_MS) {
          return { ok: false, error: `${textoRegla(u)}: fecha posterior a la actual` };
        }
        continue;
      }
      if (u.tipo === "copia") {
        if (!nombre) continue;
        const ok = [...(ctx.aprobacionesGaps?.values() ?? [])].some(
          (a) => a.nombre === f.nombre && a.rol === f.rol && a.fecha === f.fecha,
        );
        if (!ok) return { ok: false, error: "La copia de la aprobación de la tabla de gaps no coincide con una versión aprobada" };
        continue;
      }
      const regla: ReglaFirma = FIRMAS[u.tipo];
      if (!nombre) {
        if (f.pendiente) {
          if (!regla.pendiente) return { ok: false, error: `${regla.etiqueta}: esta firma no se puede dejar pendiente` };
          const rol = f[k.rol];
          if (rol && regla.roles !== "cualquiera" && !(regla.roles as readonly string[]).includes(rol as string)) {
            return { ok: false, error: `${regla.etiqueta}: rol no válido para la firma pendiente` };
          }
        }
        continue;
      }
      let id = f[k.id];
      if ((typeof id !== "string" || !id) && "sesion" in regla && regla.sesion) {
        // Registrado por / Editado por: es el usuario de la sesión.
        id = ctx.usuario.id;
        escribirEn(datos, u.ruta, concreta, { [k.id]: id });
      }
      if (typeof id !== "string" || !id) return { ok: false, error: `${regla.etiqueta}: la firma debe hacerse con una cuenta (no se acepta un nombre escrito)` };
      const firmante = id === ctx.usuario.id ? ctx.usuario : ctx.cofirmantes.get(id);
      if (!firmante || (id !== ctx.usuario.id && typeof token !== "string")) {
        return { ok: false, error: `${regla.etiqueta}: no se pudo verificar la cuenta que firma` };
      }
      const rol = f[k.rol];
      const sinRol = (rol === undefined || rol === "") && "sesion" in regla && !!regla.sesion;
      if (sinRol) {
        // Registro sin rol (p. ej. «Registro inicial» de un lote RETENIDO sin responsable).
        escribirEn(datos, u.ruta, concreta, { [k.nombre]: firmante.nombre });
        continue;
      }
      if (!esRolUsuario(rol) || !firmante.roles.includes(rol)) {
        return { ok: false, error: `${regla.etiqueta}: ${firmante.nombre} no tiene el rol ${String(rol || "indicado")}` };
      }
      if (regla.roles !== "cualquiera" && !(regla.roles as readonly string[]).includes(rol)) {
        return { ok: false, error: `${regla.etiqueta}: el rol ${rol} no puede firmar aquí` };
      }
      if (typeof f.fecha === "string" && f.fecha && Date.parse(f.fecha) > Date.parse(ctx.ahora) + MARGEN_FUTURO_MS) {
        return { ok: false, error: `${regla.etiqueta}: fecha posterior a la actual` };
      }
      escribirEn(datos, u.ruta, concreta, { [k.nombre]: firmante.nombre });
    }
  }
  return { ok: true, datos };
}

/** Etiquetas de las firmas que quedaron «Pendiente de firma» (con su rol). */
export function firmasPendientesDe(coleccion: Coleccion, doc: unknown): string[] {
  const out: string[] = [];
  for (const u of FIRMAS_DE[coleccion]) {
    if (u.tipo === "copia") continue;
    const k = u.claves ?? { nombre: "nombre" };
    for (const [, f] of buscar(doc, u.ruta)) {
      const nombre = typeof f[k.nombre] === "string" ? (f[k.nombre] as string).trim() : "";
      if (f.pendiente && !nombre) out.push(FIRMAS[u.tipo].etiqueta);
    }
  }
  return out;
}

/** Tokens de «Firmar con otra cuenta» presentes en el registro (para verificarlos antes). */
export function tokensDeFirma(coleccion: Coleccion, doc: unknown): string[] {
  const out = new Set<string>();
  for (const u of FIRMAS_DE[coleccion]) {
    for (const [, f] of buscar(doc, u.ruta)) if (typeof f.token === "string") out.add(f.token);
  }
  return [...out];
}
