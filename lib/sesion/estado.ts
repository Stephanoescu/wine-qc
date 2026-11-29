"use client";
// ============================================================
// Sesión del usuario en el navegador: perfil, roles y rol activo.
// El perfil se guarda en el dispositivo para poder seguir trabajando
// si se corta la conexión con la app abierta.
// ============================================================
import { useSyncExternalStore } from "react";
import { esRolUsuario, type RolUsuario } from "@/lib/config/roles";
import { borrarClave, escribirJSON, leerJSON } from "@/lib/almacen/local";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseNavegador } from "@/lib/supabase/navegador";

export interface UsuarioSesion {
  id: string;
  nombre: string;
  email: string;
  roles: RolUsuario[];
  debeCambiarContrasena: boolean;
}

export type FaseSesion = "cargando" | "sin_configurar" | "sin_sesion" | "activa";

export interface EstadoSesion {
  fase: FaseSesion;
  usuario: UsuarioSesion | null;
  rolActivo: RolUsuario | null;
  /** El perfil viene de la copia del dispositivo (sin conexión). */
  sinConexion: boolean;
}

const CLAVE_PERFIL = "wine_qc_sesion";
const claveRol = (id: string) => `wine_qc_rol_activo_${id}`;

const INICIAL: EstadoSesion = { fase: "cargando", usuario: null, rolActivo: null, sinConexion: false };
const SERVIDOR: EstadoSesion = INICIAL;

let estado: EstadoSesion = INICIAL;
const oyentes = new Set<() => void>();
let iniciado = false;

function fijar(e: EstadoSesion) {
  estado = e;
  for (const fn of oyentes) fn();
}

function rolGuardado(u: UsuarioSesion): RolUsuario | null {
  const r = leerJSON<string>(claveRol(u.id));
  if (esRolUsuario(r) && u.roles.includes(r)) return r;
  return u.roles[0] ?? null;
}

function normalizar(x: unknown): UsuarioSesion | null {
  const u = x as Partial<UsuarioSesion> | null;
  if (!u || typeof u.id !== "string" || typeof u.nombre !== "string") return null;
  return {
    id: u.id,
    nombre: u.nombre,
    email: typeof u.email === "string" ? u.email : "",
    roles: Array.isArray(u.roles) ? u.roles.filter(esRolUsuario) : [],
    debeCambiarContrasena: !!u.debeCambiarContrasena,
  };
}

/** Lee la sesión y el perfil (del servidor, o de la copia local si no hay conexión). */
export async function recargarSesion(): Promise<void> {
  if (!supabaseConfigurado()) {
    fijar({ fase: "sin_configurar", usuario: null, rolActivo: null, sinConexion: false });
    return;
  }
  const sb = supabaseNavegador();
  const { data } = await sb.auth.getSession();
  if (!data.session) {
    borrarClave(CLAVE_PERFIL);
    fijar({ fase: "sin_sesion", usuario: null, rolActivo: null, sinConexion: false });
    return;
  }
  try {
    const r = await fetch("/api/sesion", { cache: "no-store" });
    if (r.status === 401) {
      await sb.auth.signOut({ scope: "local" });
      borrarClave(CLAVE_PERFIL);
      fijar({ fase: "sin_sesion", usuario: null, rolActivo: null, sinConexion: false });
      return;
    }
    if (!r.ok) throw new Error(String(r.status));
    const u = normalizar(await r.json());
    if (!u) throw new Error("perfil");
    escribirJSON(CLAVE_PERFIL, u);
    fijar({ fase: "activa", usuario: u, rolActivo: rolGuardado(u), sinConexion: false });
  } catch {
    // Sin conexión: usar el perfil guardado si es de la misma cuenta.
    const u = normalizar(leerJSON(CLAVE_PERFIL));
    if (u && u.id === data.session.user.id) fijar({ fase: "activa", usuario: u, rolActivo: rolGuardado(u), sinConexion: true });
    else fijar({ fase: "sin_sesion", usuario: null, rolActivo: null, sinConexion: true });
  }
}

function iniciar() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;
  void recargarSesion();
  if (supabaseConfigurado()) {
    supabaseNavegador().auth.onAuthStateChange((evento) => {
      if (evento === "SIGNED_IN" || evento === "SIGNED_OUT" || evento === "USER_UPDATED") void recargarSesion();
    });
  }
}

function suscribir(fn: () => void) {
  oyentes.add(fn);
  iniciar();
  return () => oyentes.delete(fn);
}

export function useSesion(): EstadoSesion {
  return useSyncExternalStore(
    suscribir,
    () => estado,
    () => SERVIDOR,
  );
}

export function getSesion(): EstadoSesion {
  return estado;
}

export function cambiarRolActivo(rol: RolUsuario): void {
  const u = estado.usuario;
  if (!u || !u.roles.includes(rol)) return;
  escribirJSON(claveRol(u.id), rol);
  fijar({ ...estado, rolActivo: rol });
}

export async function iniciarSesion(email: string, contrasena: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const sb = supabaseNavegador();
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: contrasena });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("invalid")) return { ok: false, error: "Correo o contraseña incorrectos." };
    if (m.includes("banned")) return { ok: false, error: "La cuenta está desactivada. Consulte al Administrador." };
    return { ok: false, error: error.message };
  }
  await recargarSesion();
  if (estado.fase !== "activa") {
    await sb.auth.signOut({ scope: "local" });
    return { ok: false, error: "La cuenta no está activa en VitiControl-IE. Consulte al Administrador." };
  }
  return { ok: true };
}

export async function cerrarSesion(): Promise<void> {
  if (supabaseConfigurado()) await supabaseNavegador().auth.signOut({ scope: "local" });
  borrarClave(CLAVE_PERFIL);
  fijar({ fase: "sin_sesion", usuario: null, rolActivo: null, sinConexion: false });
}
