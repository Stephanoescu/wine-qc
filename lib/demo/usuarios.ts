// ============================================================
// Usuarios de demostración (modelo de tesis: sin inicio de sesión).
// Se guardan en el navegador. El usuario y el rol activos firman.
// ============================================================
import { useSyncExternalStore } from "react";
import { escribirJSON, escribirLista, leerJSON, leerLista, tieneId, type Resultado } from "@/lib/almacen/local";
import { esRolUsuario, type RolUsuario } from "@/lib/config/roles";

export const CLAVE_USUARIOS = "wine_qc_usuarios";
export const CLAVE_ACTIVO = "wine_qc_usuario_activo";

export interface UsuarioDemo {
  id: string;
  nombre: string;
  roles: RolUsuario[];
  activo: boolean;
}

export interface Actuando {
  usuario: UsuarioDemo;
  rol: RolUsuario;
}

/** Usuarios de ejemplo: uno por rol (nombres genéricos de demostración). */
export const USUARIOS_POR_DEFECTO: UsuarioDemo[] = [
  { id: "demo-admin", nombre: "Administrador (demo)", roles: ["Administrador"], activo: true },
  { id: "demo-operario", nombre: "Operario (demo)", roles: ["Operario/a"], activo: true },
  { id: "demo-produccion", nombre: "Jefe de Producción (demo)", roles: ["Producción/Planta"], activo: true },
  { id: "demo-mantenimiento", nombre: "Técnico de Mantenimiento (demo)", roles: ["Mantenimiento"], activo: true },
  { id: "demo-laboratorio", nombre: "Analista de Laboratorio (demo)", roles: ["Laboratorio"], activo: true },
  { id: "demo-calidad", nombre: "Responsable de Calidad (demo)", roles: ["Calidad"], activo: true },
  { id: "demo-enologia", nombre: "Enólogo/a (demo)", roles: ["Enología"], activo: true },
  { id: "demo-recepcion", nombre: "Encargado de Recepción (demo)", roles: ["Recepción"], activo: true },
];

export function esUsuario(x: unknown): x is UsuarioDemo {
  const u = x as Partial<UsuarioDemo> | null;
  return tieneId(x) && typeof u?.nombre === "string" && Array.isArray(u.roles);
}

function normalizar(u: UsuarioDemo): UsuarioDemo {
  return { id: u.id, nombre: u.nombre, roles: [...new Set(u.roles.filter(esRolUsuario))], activo: u.activo !== false };
}

// ─────────────────────────────────────────
// Almacén
// ─────────────────────────────────────────
export function getUsuarios(): UsuarioDemo[] {
  const l = leerLista(CLAVE_USUARIOS, esUsuario).map(normalizar);
  return l.length ? l : USUARIOS_POR_DEFECTO.map((u) => ({ ...u, roles: [...u.roles] }));
}

export function erroresUsuario(u: UsuarioDemo, todos: UsuarioDemo[]): string[] {
  const e: string[] = [];
  if (!u.nombre.trim()) e.push("Escriba el nombre");
  if (u.roles.length === 0) e.push("Asigne al menos un rol");
  if (todos.some((x) => x.id !== u.id && x.nombre.trim().toLowerCase() === u.nombre.trim().toLowerCase())) e.push("Ya existe un usuario con ese nombre");
  const quedanAdmins = todos.map((x) => (x.id === u.id ? u : x)).filter((x) => x.activo && x.roles.includes("Administrador"));
  if (quedanAdmins.length === 0) e.push("Debe quedar al menos un Administrador activo");
  return e;
}

export function guardarUsuario(u: UsuarioDemo): Resultado {
  const todos = getUsuarios();
  const errores = erroresUsuario(u, todos);
  if (errores.length) return { ok: false, error: errores[0] };
  const limpio = { ...normalizar(u), nombre: u.nombre.trim() };
  const lista = todos.some((x) => x.id === u.id) ? todos.map((x) => (x.id === u.id ? limpio : x)) : [...todos, limpio];
  const r = escribirLista(CLAVE_USUARIOS, lista);
  if (r.ok) avisar();
  return r;
}

/** Sustituye todos los usuarios (respaldo o «Borrar todo»). */
export function reemplazarUsuarios(l: UsuarioDemo[]): Resultado {
  const r = escribirLista(CLAVE_USUARIOS, l.filter(esUsuario).map(normalizar));
  if (r.ok) avisar();
  return r;
}

// ─────────────────────────────────────────
// Usuario y rol activos («Actuando como»)
// ─────────────────────────────────────────
const oyentes = new Set<() => void>();
let cache: { clave: string; valor: Actuando | null } | null = null;

function avisar() {
  cache = null;
  for (const fn of oyentes) fn();
}

/** Usuario activo y rol; si lo guardado ya no vale, el primer usuario activo con su primer rol. */
export function getActuando(): Actuando | null {
  const usuarios = getUsuarios().filter((u) => u.activo && u.roles.length > 0);
  const g = leerJSON<{ usuarioId?: string; rol?: string }>(CLAVE_ACTIVO);
  const usuario = usuarios.find((u) => u.id === g?.usuarioId) ?? usuarios[0];
  if (!usuario) return null;
  const rol = esRolUsuario(g?.rol) && usuario.roles.includes(g.rol) ? g.rol : usuario.roles[0];
  return { usuario, rol };
}

/** Quién registra un hecho (movimientos, catálogos…): el usuario y rol activos. */
export function usuarioRegistro(): { id?: string; nombre: string; rol: RolUsuario | "" } {
  const a = getActuando();
  return a ? { id: a.usuario.id, nombre: a.usuario.nombre, rol: a.rol } : { nombre: "—", rol: "" };
}

export function actuarComo(usuarioId: string, rol?: RolUsuario): void {
  const u = getUsuarios().find((x) => x.id === usuarioId && x.activo);
  if (!u) return;
  escribirJSON(CLAVE_ACTIVO, { usuarioId: u.id, rol: rol && u.roles.includes(rol) ? rol : u.roles[0] });
  avisar();
}

function instantanea(): Actuando | null {
  let clave = "";
  try {
    clave = `${localStorage.getItem(CLAVE_USUARIOS) ?? ""}|${localStorage.getItem(CLAVE_ACTIVO) ?? ""}`;
  } catch {
    clave = "";
  }
  if (!cache || cache.clave !== clave) cache = { clave, valor: getActuando() };
  return cache.valor;
}

function suscribir(fn: () => void) {
  oyentes.add(fn);
  const otraPestana = (e: StorageEvent) => {
    if (e.key === CLAVE_USUARIOS || e.key === CLAVE_ACTIVO) avisar();
  };
  window.addEventListener("storage", otraPestana);
  return () => {
    oyentes.delete(fn);
    window.removeEventListener("storage", otraPestana);
  };
}

/** Usuario y rol activos (null durante el render del servidor). */
export function useActuando(): Actuando | null {
  return useSyncExternalStore(suscribir, instantanea, () => null);
}
