"use client";

import React, { useState } from "react";
import { Database, Loader2, Plus, ShieldCheck, Trash2, UserCheck, UserX, Users } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { ROLES_USUARIO, type RolUsuario } from "@/lib/config/roles";
import { borrarTodo, cantidadDemo, cargarDatosDemo } from "@/lib/demo/datos";
import { actuarComo, erroresUsuario, getUsuarios, guardarUsuario, useActuando, type UsuarioDemo } from "@/lib/demo/usuarios";
import { nuevoId } from "@/lib/recepcion/borrador";
import { descargarRespaldo } from "@/lib/recepcion/respaldo";
import { useEsCliente } from "@/lib/use-es-cliente";
import { Aviso, FormField, SectionCard, StyledInput } from "@/components/recepcion/WizardUI";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";

export default function AdministracionPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Administración" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? <Contenido /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Contenido() {
  const actuando = useActuando();
  const esAdmin = !!actuando && puede(actuando.usuario.roles, ACCIONES.administrar);
  return (
    <>
      <Aviso tono="info" titulo="Modelo de demostración">
        No hay inicio de sesión ni contraseñas. Los usuarios son de ejemplo: el usuario elegido en «Actuando como» firma, y lo que su rol no
        permite aparece deshabilitado con su motivo. Los datos se guardan solo en este navegador.
      </Aviso>
      {!esAdmin && (
        <Aviso tono="alerta" titulo={`${motivoSinRol(ACCIONES.administrar)} para editar`}>
          Puede ver los usuarios, pero solo quien actúa como Administrador los crea o edita y carga o borra datos. Cambie de usuario en «Actuando como».
        </Aviso>
      )}
      <Usuarios esAdmin={esAdmin} />
      <DatosDemo esAdmin={esAdmin} />
    </>
  );
}

// ─────────────────────────────────────────
// Usuarios de demostración
// ─────────────────────────────────────────
function SelectorRoles({ valor, onCambiar, deshabilitado }: { valor: RolUsuario[]; onCambiar: (r: RolUsuario[]) => void; deshabilitado: boolean }) {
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
            disabled={deshabilitado}
            onClick={() => onCambiar(activo ? valor.filter((x) => x !== r) : [...valor, r])}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold disabled:opacity-60 ${activo ? "bg-marine text-white border-marine" : "bg-white text-slate-600 border-slate-200"}`}
          >
            {r}
          </button>
        );
      })}
    </div>
  );
}

function Usuarios({ esAdmin }: { esAdmin: boolean }) {
  const [usuarios, setUsuarios] = useState<UsuarioDemo[]>(() => getUsuarios());
  const [editando, setEditando] = useState<UsuarioDemo | null>(null);
  const actuando = useActuando();
  const recargar = () => setUsuarios(getUsuarios());

  return (
    <SectionCard title="Usuarios de demostración" subtitle="Nombre y uno o varios roles; las firmas usan el usuario activo" icon={Users}>
      <div className="flex flex-col gap-4">
        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
          {usuarios.map((u) => (
            <li key={u.id} className={`p-3 flex flex-wrap items-center gap-3 ${u.activo ? "" : "bg-slate-50"}`}>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-black text-marine">
                  {u.nombre}
                  {actuando?.usuario.id === u.id && <span className="ml-2 text-[10px] font-black uppercase text-gold-dark">Actuando</span>}
                  {!u.activo && <span className="ml-2 text-[10px] font-black uppercase text-red-700">Inactivo</span>}
                </p>
                <p className="text-xs font-medium text-slate-600">{u.roles.join(" · ")}</p>
              </div>
              {u.activo && actuando?.usuario.id !== u.id && (
                <button type="button" onClick={() => actuarComo(u.id)} className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-marine bg-white">
                  Actuar como
                </button>
              )}
              <button
                type="button"
                disabled={!esAdmin}
                title={esAdmin ? undefined : motivoSinRol(ACCIONES.administrar)}
                onClick={() => setEditando({ ...u, roles: [...u.roles] })}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-bold text-marine bg-white disabled:opacity-50"
              >
                Editar
              </button>
            </li>
          ))}
        </ul>
        {editando ? (
          <EditorUsuario
            inicial={editando}
            onCancelar={() => setEditando(null)}
            onGuardado={() => {
              setEditando(null);
              recargar();
            }}
          />
        ) : (
          <button
            type="button"
            disabled={!esAdmin}
            title={esAdmin ? undefined : motivoSinRol(ACCIONES.administrar)}
            onClick={() => setEditando({ id: `usuario-${nuevoId()}`, nombre: "", roles: [], activo: true })}
            className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
          >
            <Plus className="w-4 h-4" /> Nuevo usuario
          </button>
        )}
      </div>
    </SectionCard>
  );
}

function EditorUsuario({ inicial, onCancelar, onGuardado }: { inicial: UsuarioDemo; onCancelar: () => void; onGuardado: () => void }) {
  const [u, setU] = useState(inicial);
  const [error, setError] = useState<string | null>(null);
  const errores = erroresUsuario(u, getUsuarios());

  function guardar() {
    const r = guardarUsuario(u);
    if (r.ok) onGuardado();
    else setError(r.error);
  }

  return (
    <div className="flex flex-col gap-3 p-4 rounded-xl border border-gold/40 bg-gold/5">
      <p className="text-sm font-black text-marine">{inicial.nombre ? `Editar «${inicial.nombre}»` : "Nuevo usuario"}</p>
      <FormField label="Nombre (como aparece en las firmas)" required>
        <StyledInput value={u.nombre} onChange={(e) => setU({ ...u, nombre: e.target.value })} placeholder="Ej.: Enólogo/a (demo)" />
      </FormField>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-bold text-marine-light">
          Roles <span className="text-gold-dark">*</span>
        </p>
        <SelectorRoles valor={u.roles} onCambiar={(roles) => setU({ ...u, roles })} deshabilitado={false} />
      </div>
      <button
        type="button"
        role="checkbox"
        aria-checked={u.activo}
        onClick={() => setU({ ...u, activo: !u.activo })}
        className={`self-start inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-bold ${u.activo ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}
      >
        {u.activo ? <UserCheck className="w-4 h-4" /> : <UserX className="w-4 h-4" />}
        {u.activo ? "Activo" : "Inactivo (no aparece en «Actuando como»)"}
      </button>
      {errores.length > 0 && <p className="text-xs font-medium text-slate-600">Falta: {errores.join(" · ")}</p>}
      {error && <p className="text-sm font-bold text-red-700">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={errores.length > 0}
          onClick={guardar}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
        >
          <ShieldCheck className="w-4 h-4" /> Guardar
        </button>
        <button type="button" onClick={onCancelar} className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-600">
          Cancelar
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────
// Datos de demostración
// ─────────────────────────────────────────
function DatosDemo({ esAdmin }: { esAdmin: boolean }) {
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error" | "alerta"; texto: string } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [texto, setTexto] = useState("");
  const [demo, setDemo] = useState(() => cantidadDemo());

  function cargar() {
    if (!confirm("¿Cargar los datos de demostración? Se agregan 10 lotes DEMO, catálogos DEMO, trituraciones, maceraciones, dosificaciones y un trasiego DEMO y, si no hay otra, una tabla de gaps DEMO. No se toca lo demás.")) return;
    const r = cargarDatosDemo();
    if (!r.ok) {
      setMensaje({ tono: "error", texto: r.error });
      return;
    }
    const t = r.resumen!.tablaGaps;
    setDemo(cantidadDemo());
    setMensaje({
      tono: t === "omitida" ? "alerta" : "ok",
      texto: `Se cargaron ${r.resumen!.lotes} lotes DEMO (DEMO-001 liberado y listo para triturar, DEMO-002 retenido, DEMO-003 rechazado; DEMO-004 a DEMO-009 triturados y entregados a T-01, T-02 y T-03; DEMO-010 como vino en T-04), con tanques, equipos, instrumentos, producto y campaña DEMO.${
        r.resumen!.trituracion !== "creada" && r.resumen!.trituracion !== "ya_estaba" ? ` Trituración DEMO no creada: ${r.resumen!.trituracion}.` : ""
      }${r.resumen!.perfilMaceracion === "omitido" ? " No se agregó el perfil de maceración DEMO porque ya hay perfiles de maceración." : " Perfil de maceración PM-001 v1 DEMO aprobado."} Maceraciones DEMO (A terminada y Conforme, B fuera del máximo y pendiente, C en contacto): ${r.resumen!.maceraciones}. Dosificación (DOS-0001 cerrada, DOS-0002 en borrador desde la pantalla 2, DOS-0003 cerrada sin corrección): ${r.resumen!.dosificaciones}. Trasiego (TRA-0001 T-04 → T-06 cerrado; TRA-0002 T-06 → T-02 en borrador desde la pantalla 03): ${r.resumen!.trasiegos}. SPC de Maceración: ${r.resumen!.spc}.${
        t === "creada" ? " Se aprobó la tabla de gaps «DEMO — valores ficticios»." : t === "ya_estaba" ? " La tabla de gaps DEMO ya estaba." : " No se agregó la tabla de gaps DEMO porque ya hay una tabla aprobada."
      }`,
    });
  }

  async function exportarAntes() {
    setOcupado(true);
    try {
      await descargarRespaldo();
    } finally {
      setOcupado(false);
    }
  }

  async function borrar() {
    setOcupado(true);
    await borrarTodo();
    setOcupado(false);
    setConfirmando(false);
    setTexto("");
    setDemo(0);
    setMensaje({ tono: "ok", texto: "Se borraron todos los datos de este navegador. Los usuarios volvieron a los de demostración por defecto." });
  }

  const motivo = esAdmin ? undefined : motivoSinRol(ACCIONES.administrar);
  return (
    <SectionCard title="Datos de demostración" subtitle="Para presentar el modelo. Todo lo cargado queda marcado como DEMO" icon={Database}>
      <div className="flex flex-col gap-4">
        <p className="text-sm font-medium text-slate-700">
          Lotes DEMO en este navegador: <strong>{demo}</strong>. Los valores son ficticios: no son datos reales de la bodega.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!esAdmin || ocupado}
            title={motivo}
            onClick={cargar}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200"
          >
            <Database className="w-4 h-4" /> Cargar datos de demostración
          </button>
          <button
            type="button"
            disabled={!esAdmin || ocupado}
            title={motivo}
            onClick={() => setConfirmando(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm font-bold disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" /> Borrar todo
          </button>
        </div>
        {confirmando && (
          <Aviso tono="error" titulo="Borrar todos los datos de este navegador">
            <div className="flex flex-col gap-3">
              <span>
                Se borran lotes, trituraciones, tabla de gaps, comprobaciones, bitácoras, borradores y fotos, reales y DEMO. Los usuarios vuelven a los de
                demostración por defecto. No se puede deshacer.
              </span>
              <button type="button" onClick={() => void exportarAntes()} disabled={ocupado} className="self-start px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine">
                {ocupado ? <Loader2 className="w-4 h-4 animate-spin inline" /> : null} Exportar un respaldo antes
              </button>
              <FormField label="Escriba BORRAR para confirmar" required>
                <StyledInput value={texto} onChange={(e) => setTexto(e.target.value)} autoComplete="off" />
              </FormField>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={texto.trim().toUpperCase() !== "BORRAR" || ocupado}
                  onClick={() => void borrar()}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-bold disabled:opacity-50"
                >
                  Borrar todo
                </button>
                <button type="button" onClick={() => setConfirmando(false)} className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-600">
                  Cancelar
                </button>
              </div>
            </div>
          </Aviso>
        )}
        {mensaje && <Aviso tono={mensaje.tono} titulo={mensaje.texto} />}
      </div>
    </SectionCard>
  );
}
