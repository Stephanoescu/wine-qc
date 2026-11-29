"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { DatabaseZap, KeyRound, Loader2, Plus, ShieldCheck, Upload, UserCheck, UserX, Users } from "lucide-react";
import { ACCIONES, puede } from "@/lib/config/permisos";
import { ROLES_USUARIO, type RolUsuario } from "@/lib/config/roles";
import { LARGO_MINIMO_CONTRASENA } from "@/lib/config/sesion";
import { fechaHoraLima } from "@/lib/fecha";
import { importarALaBase, type ProgresoImportacion, type ResumenImportacion } from "@/lib/admin/importar";
import type { UsuarioAdmin } from "@/lib/admin/tipos";
import { analizarRespaldo, crearRespaldo, datosActuales, planificarImportacionCompleta, type FuenteRespaldo, type PlanCompleto, type Respaldo } from "@/lib/recepcion/respaldo";
import { useSesion } from "@/lib/sesion/estado";
import { datosPrevios, useSync } from "@/lib/sync/motor";
import { useDatos } from "@/lib/use-datos";
import { Aviso, FormField, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";

export default function AdministracionPage() {
  const sesion = useSesion();
  const datos = useDatos();
  const esAdmin = !!sesion.usuario && puede(sesion.usuario.roles, ACCIONES.administrar);
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Administración" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {sesion.fase === "sin_configurar" ? (
          <Aviso tono="alerta" titulo="Modo local: Supabase no está configurado" />
        ) : !datos.listo ? (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        ) : !esAdmin ? (
          <Aviso tono="error" titulo="Solo el Administrador puede usar esta pantalla" />
        ) : (
          <>
            <Usuarios propioId={sesion.usuario!.id} />
            <Importar />
          </>
        )}
      </main>
    </div>
  );
}

// ─────────────────────────────────────────
// Usuarios
// ─────────────────────────────────────────
async function llamar(url: string, metodo: string, cuerpo?: unknown): Promise<{ ok: boolean; error?: string; datos?: unknown }> {
  try {
    const r = await fetch(url, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
    const c = (await r.json().catch(() => ({}))) as { error?: string };
    return r.ok ? { ok: true, datos: c } : { ok: false, error: c.error ?? `Error ${r.status}` };
  } catch {
    return { ok: false, error: "Sin conexión con el servidor." };
  }
}

function SelectorRoles({ valor, onCambiar }: { valor: RolUsuario[]; onCambiar: (r: RolUsuario[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ROLES_USUARIO.map((r) => {
        const activo = valor.includes(r);
        return (
          <button
            key={r}
            type="button"
            role="checkbox"
            aria-checked={activo}
            onClick={() => onCambiar(activo ? valor.filter((x) => x !== r) : [...valor, r])}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold ${activo ? "bg-marine text-white border-marine" : "bg-white text-slate-600 border-slate-200"}`}
          >
            {r}
          </button>
        );
      })}
    </div>
  );
}

function Usuarios({ propioId }: { propioId: string }) {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nuevo, setNuevo] = useState(false);

  const cargar = useCallback(async () => {
    const r = await llamar("/api/admin/usuarios", "GET");
    if (r.ok) setUsuarios((r.datos as { usuarios: UsuarioAdmin[] }).usuarios);
    else setError(r.error ?? null);
  }, []);

  useEffect(() => {
    let vivo = true;
    void llamar("/api/admin/usuarios", "GET").then((r) => {
      if (!vivo) return;
      if (r.ok) setUsuarios((r.datos as { usuarios: UsuarioAdmin[] }).usuarios);
      else setError(r.error ?? null);
    });
    return () => {
      vivo = false;
    };
  }, []);

  return (
    <SectionCard title="Usuarios" subtitle="Cuentas con contraseña temporal; cada usuario la cambia en su primer ingreso" icon={Users}>
      <div className="flex flex-col gap-4">
        {error && <Aviso tono="error" titulo={error} />}
        {!usuarios ? (
          <p className="text-sm font-bold text-marine flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Cargando usuarios…
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
            {usuarios.map((u) => (
              <FilaUsuario key={u.id} u={u} propio={u.id === propioId} onCambio={cargar} />
            ))}
          </ul>
        )}
        {nuevo ? (
          <NuevoUsuario
            onCancelar={() => setNuevo(false)}
            onCreado={() => {
              setNuevo(false);
              void cargar();
            }}
          />
        ) : (
          <button type="button" onClick={() => setNuevo(true)} className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold">
            <Plus className="w-4 h-4" /> Nuevo usuario
          </button>
        )}
      </div>
    </SectionCard>
  );
}

function FilaUsuario({ u, propio, onCambio }: { u: UsuarioAdmin; propio: boolean; onCambio: () => void }) {
  const [editando, setEditando] = useState(false);
  const [roles, setRoles] = useState<RolUsuario[]>(u.roles as RolUsuario[]);
  const [nombre, setNombre] = useState(u.nombre);
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function guardar(cuerpo: unknown, mensaje: string) {
    setError(null);
    setOk(null);
    const r = await llamar(`/api/admin/usuarios/${encodeURIComponent(u.id)}`, "PATCH", cuerpo);
    if (!r.ok) setError(r.error ?? "No se pudo guardar.");
    else {
      setOk(mensaje);
      onCambio();
    }
  }

  return (
    <li className={`p-3 sm:p-4 flex flex-col gap-3 ${u.activo ? "" : "bg-slate-50"}`}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-black text-marine">
            {u.nombre} {propio && <span className="text-xs font-bold text-slate-500">(usted)</span>}
            {!u.activo && <span className="ml-2 text-[10px] font-black uppercase text-red-700">Desactivado</span>}
            {u.debeCambiarContrasena && u.activo && <span className="ml-2 text-[10px] font-black uppercase text-amber-800">Contraseña temporal</span>}
          </p>
          <p className="text-xs font-medium text-slate-500 break-all">{u.email}</p>
          <p className="text-xs font-medium text-slate-600 mt-1">{u.roles.join(" · ") || "Sin roles"}</p>
          <p className="text-[11px] text-slate-400">Último ingreso: {u.ultimoIngreso ? fechaHoraLima(u.ultimoIngreso) : "nunca"}</p>
        </div>
        <button type="button" onClick={() => setEditando((x) => !x)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-marine bg-white">
          {editando ? "Cerrar" : "Editar"}
        </button>
      </div>
      {editando && (
        <div className="flex flex-col gap-3 p-3 rounded-xl border border-slate-200 bg-white">
          <FormField label="Nombre (como aparece en las firmas)" required>
            <StyledInput value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </FormField>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Roles</p>
            <SelectorRoles valor={roles} onCambiar={setRoles} />
          </div>
          <button
            type="button"
            disabled={!nombre.trim() || roles.length === 0}
            onClick={() => void guardar({ nombre, roles }, "Nombre y roles guardados.")}
            className="self-start px-4 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-400"
          >
            Guardar nombre y roles
          </button>
          <div className="h-px bg-slate-100" />
          <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
            <div className="flex-1">
              <FormField label="Nueva contraseña temporal" ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres; deberá cambiarla al ingresar`}>
                <StyledInput type="text" autoComplete="off" value={clave} onChange={(e) => setClave(e.target.value)} />
              </FormField>
            </div>
            <button
              type="button"
              disabled={clave.length < LARGO_MINIMO_CONTRASENA}
              onClick={() => void guardar({ contrasena: clave }, "Contraseña restablecida. Entréguela en persona.").then(() => setClave(""))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-50"
            >
              <KeyRound className="w-4 h-4" /> Restablecer
            </button>
          </div>
          {!propio && (
            <button
              type="button"
              onClick={() => {
                if (u.activo && !confirm(`¿Desactivar a ${u.nombre}? No podrá iniciar sesión; sus firmas anteriores se conservan.`)) return;
                void guardar({ activo: !u.activo }, u.activo ? "Usuario desactivado." : "Usuario activado.");
              }}
              className={`self-start inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold border ${u.activo ? "border-red-200 text-red-700 bg-red-50" : "border-emerald-200 text-emerald-800 bg-emerald-50"}`}
            >
              {u.activo ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
              {u.activo ? "Desactivar" : "Activar"}
            </button>
          )}
          {error && <p className="text-sm font-bold text-red-700">{error}</p>}
          {ok && <p className="text-sm font-bold text-emerald-800">{ok}</p>}
        </div>
      )}
    </li>
  );
}

function NuevoUsuario({ onCancelar, onCreado }: { onCancelar: () => void; onCreado: () => void }) {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [roles, setRoles] = useState<RolUsuario[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const valido = nombre.trim() && email.trim() && clave.length >= LARGO_MINIMO_CONTRASENA && roles.length > 0;

  async function crear() {
    setEnviando(true);
    setError(null);
    const r = await llamar("/api/admin/usuarios", "POST", { nombre, email, contrasena: clave, roles });
    setEnviando(false);
    if (r.ok) onCreado();
    else setError(r.error ?? "No se pudo crear.");
  }

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl border border-gold/40 bg-gold/5">
      <p className="text-sm font-black text-marine">Nuevo usuario</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Nombre y apellido" required>
          <StyledInput value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="off" />
        </FormField>
        <FormField label="Correo" required>
          <StyledInput type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" />
        </FormField>
        <div className="sm:col-span-2">
          <FormField label="Contraseña temporal" required ayuda={`Al menos ${LARGO_MINIMO_CONTRASENA} caracteres. Entréguela en persona; deberá cambiarla al ingresar.`}>
            <StyledInput type="text" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="off" />
          </FormField>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-marine-light">
          Roles <span className="text-gold-dark">*</span>
        </p>
        <SelectorRoles valor={roles} onCambiar={setRoles} />
      </div>
      {error && <p className="text-sm font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!valido || enviando} onClick={() => void crear()} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-400">
          {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />} Crear usuario
        </button>
        <button type="button" onClick={onCancelar} className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
          Cancelar
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Migración: importar respaldo JSON a la base
// ─────────────────────────────────────────
function filas(p: PlanCompleto) {
  return [
    { nombre: "Lotes", ...p.lotes },
    { nombre: "Trituraciones", ...p.trituraciones },
    { nombre: "Versiones de la tabla de gaps", ...p.versiones },
    { nombre: "Comprobaciones (Registro D)", ...p.comprobaciones },
  ].map((f) => ({ nombre: f.nombre, nuevos: f.nuevos.length, actualizados: f.actualizados.length, sinCambios: f.sinCambios }));
}

function Importar() {
  const archivo = useRef<HTMLInputElement>(null);
  const sync = useSync();
  const [pendiente, setPendiente] = useState<{ plan: PlanCompleto; respaldo: Respaldo; nombre: string } | null>(null);
  const [progreso, setProgreso] = useState<ProgresoImportacion | null>(null);
  const [resumen, setResumen] = useState<ResumenImportacion | null>(null);
  const [error, setError] = useState<string | null>(null);

  function preparar(respaldo: Respaldo, nombre: string) {
    setResumen(null);
    setError(null);
    // Se compara con lo que ya está en la base (réplica recién sincronizada): reimportar no duplica.
    setPendiente({ plan: planificarImportacionCompleta(respaldo, datosActuales()), respaldo, nombre });
  }

  async function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    try {
      preparar(analizarRespaldo(await f.text()), f.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo leer el archivo.");
    }
  }

  async function deEsteDispositivo() {
    const { respaldo } = await crearRespaldo(new Date(), undefined, datosPrevios() as unknown as FuenteRespaldo);
    preparar(respaldo, "datos anteriores de este dispositivo");
  }

  async function confirmar() {
    if (!pendiente) return;
    setError(null);
    try {
      setResumen(await importarALaBase(pendiente.plan, pendiente.respaldo, setProgreso));
    } catch (err) {
      setError(err instanceof Error ? err.message : "La importación se interrumpió. Puede volver a importar: no se duplica.");
    } finally {
      setProgreso(null);
      setPendiente(null);
    }
  }

  const total = pendiente ? filas(pendiente.plan).reduce((s, f) => s + f.nuevos + f.actualizados, 0) : 0;
  return (
    <SectionCard title="Importar respaldo JSON a la base de datos" subtitle="Migración de los respaldos v1 y v2 de la app" icon={DatabaseZap}>
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-slate-700">
          Conserva los ids, las bitácoras, las firmas escritas a mano y las fotos. Se compara con lo que ya está en la base: lo repetido no se vuelve a
          cargar y, si un registro está en ambos, queda la versión más reciente.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => archivo.current?.click()}
            disabled={!!progreso}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-50"
          >
            <Upload className="w-4 h-4" /> Elegir respaldo (JSON)
          </button>
          {sync.datosPrevios > 0 && (
            <button
              type="button"
              onClick={() => void deEsteDispositivo()}
              disabled={!!progreso}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-50"
            >
              Importar los datos anteriores de este dispositivo
            </button>
          )}
          <input ref={archivo} type="file" accept="application/json,.json" className="hidden" onChange={alElegir} />
        </div>

        {pendiente && !progreso && (
          <Aviso tono="info" titulo={`Importar «${pendiente.nombre}»`}>
            <div className="flex flex-col gap-2">
              <ul className="flex flex-col gap-0.5">
                {filas(pendiente.plan).map((f) => (
                  <li key={f.nombre}>
                    <strong>{f.nombre}:</strong> {f.nuevos} nuevo(s), {f.actualizados} actualizado(s), {f.sinCambios} ya en la base
                  </li>
                ))}
              </ul>
              {pendiente.plan.trituraciones.descartadosPorLote > 0 && (
                <span className="font-bold text-amber-800">
                  {pendiente.plan.trituraciones.descartadosPorLote} registro(s) de trituración no se importan: su lote ya tiene otro más reciente.
                </span>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void confirmar()}
                  disabled={total === 0 && (pendiente.respaldo.eliminaciones?.length ?? 0) === 0}
                  className="px-4 py-2 rounded-lg bg-marine text-white text-sm font-bold disabled:opacity-50"
                >
                  {total === 0 ? "Nada nuevo que importar" : `Importar ${total} registro(s)`}
                </button>
                <button type="button" onClick={() => setPendiente(null)} className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-bold text-slate-600">
                  Cancelar
                </button>
              </div>
            </div>
          </Aviso>
        )}
        {progreso && (
          <p className="flex items-center gap-2 text-sm font-bold text-marine">
            <Loader2 className="w-4 h-4 animate-spin" /> {progreso.etapa}… {progreso.total > 1 ? `${progreso.hechos} de ${progreso.total}` : ""}
          </p>
        )}
        {resumen && (
          <Aviso tono={resumen.errores.length ? "alerta" : "ok"} titulo={`Importación terminada: ${resumen.registros} registro(s), ${resumen.fotos} foto(s), ${resumen.eliminaciones} entrada(s) de eliminaciones`}>
            {resumen.errores.length > 0 && (
              <ul className="flex flex-col gap-0.5">
                {resumen.errores.slice(0, 20).map((e) => (
                  <li key={`${e.coleccion}-${e.id}`}>
                    {e.coleccion} {e.id.slice(0, 8)}: {e.error}
                  </li>
                ))}
              </ul>
            )}
          </Aviso>
        )}
        {error && <Aviso tono="error" titulo={error} />}
      </div>
    </SectionCard>
  );
}
