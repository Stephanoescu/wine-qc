"use client";

import React, { useState } from "react";
import { BadgeCheck, CopyPlus, Plus, Save } from "lucide-react";
import { motivoSinRol, puede } from "@/lib/config/permisos";
import { getCatalogo } from "@/lib/catalogos/almacen";
import { VARIEDADES_UVA } from "@/lib/config/recepcion";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import {
  NOMBRE_ESTADO_PERFIL,
  aprobarPerfil,
  faltantesPerfil,
  getPerfiles,
  guardarBorradorPerfil,
  guardarPerfiles,
  nuevaVersion,
  nuevoBorrador,
  type DefinicionPerfil,
  type PerfilParametros,
} from "@/lib/operacion/perfiles";
import type { FirmaRol } from "@/lib/trituracion/tipos";
import { fechaHora } from "@/components/lote/InformeLote";
import { EtiquetaDemo } from "@/components/demo/EtiquetaDemo";
import { Aviso, FormField, NumeroInput, StyledInput, StyledSelect, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { AvisoParametrosPorCompletar } from "./Basicos";

function firmaActiva(): FirmaRol {
  const u = usuarioRegistro();
  return { nombre: u.nombre, rol: u.rol, fecha: new Date().toISOString(), ...(u.id ? { usuarioId: u.id } : {}) };
}

/**
 * Editor genérico de un perfil versionado. Un borrador se edita y se aprueba
 * (solo los roles aprobadores, con todos los parámetros); un aprobado u
 * obsoleto es de solo lectura y se cambia creando una nueva versión.
 */
export function EditorPerfil({ def, inicial, onCambio }: { def: DefinicionPerfil; inicial: PerfilParametros; onCambio: (p: PerfilParametros) => void }) {
  const actuando = useActuando();
  const [p, setP] = useState(inicial);
  const [mensaje, setMensaje] = useState<{ tono: "ok" | "error"; texto: string } | null>(null);
  const rolesEdicion = def.rolesEdicion ?? def.rolesAprobacion;
  const puedeEditar = !!actuando && puede(actuando.usuario.roles, rolesEdicion);
  const editable = p.estado === "borrador" && puedeEditar;
  const faltan = faltantesPerfil(def, p);
  const puedeAprobar = !!actuando && puede(actuando.usuario.roles, def.rolesAprobacion);
  const productos = getCatalogo("productos").filter((x) => x.activo);
  const set = (c: Partial<PerfilParametros>) => setP((x) => ({ ...x, ...c }));
  const setValor = (k: string, v: string) => setP((x) => ({ ...x, valores: { ...x.valores, [k]: v } }));

  function guardar() {
    const r = guardarBorradorPerfil(p, new Date().toISOString());
    setMensaje(r.ok ? { tono: "ok", texto: "Borrador guardado." } : { tono: "error", texto: r.error });
    if (r.ok) onCambio(p);
  }

  function aprobar() {
    const g = guardarBorradorPerfil(p, new Date().toISOString());
    if (!g.ok) return setMensaje({ tono: "error", texto: g.error });
    if (!confirm(`¿Aprobar ${p.codigo} v${p.version}? La versión aprobada anterior quedará obsoleta; las operaciones ya hechas conservan la que usaron.`)) return;
    const rol = actuando && def.rolesAprobacion.find((r) => actuando.usuario.roles.includes(r));
    const r = aprobarPerfil(def, p.id, getPerfiles(), { ...firmaActiva(), rol: rol ?? "" }, new Date().toISOString());
    if (!r.ok) return setMensaje({ tono: "error", texto: r.error });
    guardarPerfiles(r.perfiles);
    const nuevo = r.perfiles.find((x) => x.id === p.id)!;
    setP(nuevo);
    onCambio(nuevo);
    setMensaje({ tono: "ok", texto: "Perfil aprobado." });
  }

  function versionNueva() {
    const v = nuevaVersion(p, getPerfiles(), firmaActiva(), new Date().toISOString());
    const g = guardarBorradorPerfil(v, new Date().toISOString());
    if (!g.ok) return setMensaje({ tono: "error", texto: g.error });
    onCambio(v);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-lg font-black text-marine font-mono">
          {p.codigo} v{p.version}
        </p>
        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700">{NOMBRE_ESTADO_PERFIL[p.estado]}</span>
        {p.aprobacion && (
          <span className="text-xs text-slate-500">
            Aprobado por {p.aprobacion.nombre} ({p.aprobacion.rol}) · {fechaHora(p.aprobacion.fecha)}
          </span>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormField label="Variedad">
          <StyledSelect disabled={!editable} value={p.alcance.variedad} onChange={(e) => set({ alcance: { ...p.alcance, variedad: e.target.value } })} options={VARIEDADES_UVA} />
        </FormField>
        <FormField label="Producto">
          <select
            disabled={!editable}
            value={p.alcance.productoId}
            onChange={(e) => set({ alcance: { ...p.alcance, productoId: e.target.value } })}
            className={`${inputBaseClasses} py-2!`}
          >
            <option value="">Cualquiera</option>
            {productos.map((x) => (
              <option key={x.id} value={x.id}>
                {x.nombre}
              </option>
            ))}
          </select>
        </FormField>
        <FormField label="Etapa">
          <StyledInput disabled={!editable} value={p.alcance.etapa} onChange={(e) => set({ alcance: { ...p.alcance, etapa: e.target.value } })} />
        </FormField>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {def.campos.map((c) => (
          <FormField key={c.clave} label={c.etiqueta} required={c.requerido} ayuda={c.ayuda ?? "Vacío = por definir (no es cero)"}>
            {c.tipo === "texto" ? (
              <textarea
                rows={2}
                disabled={!editable}
                value={p.valores[c.clave] ?? ""}
                onChange={(e) => setValor(c.clave, e.target.value)}
                className={`${inputBaseClasses} resize-y disabled:bg-slate-50 disabled:text-slate-600`}
              />
            ) : c.tipo === "sino" ? (
              <select
                aria-label={c.etiqueta}
                disabled={!editable}
                value={p.valores[c.clave] ?? ""}
                onChange={(e) => setValor(c.clave, e.target.value)}
                className={`${inputBaseClasses} py-2! disabled:bg-slate-50 disabled:text-slate-600`}
              >
                <option value="">Por definir</option>
                <option value="Sí">Sí</option>
                <option value="No">No</option>
              </select>
            ) : c.tipo === "duracion" ? (
              <CampoDuracion deshabilitado={!editable} valor={p.valores[c.clave] ?? ""} onCambiar={(v) => setValor(c.clave, v)} />
            ) : (
              <NumeroInput disabled={!editable} unidad={c.tipo === "minutos" ? "min" : c.unidad} value={p.valores[c.clave] ?? ""} onChange={(v) => setValor(c.clave, v)} placeholder="—" />
            )}
          </FormField>
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <FormField label="Vigente desde">
          <StyledInput type="date" disabled={!editable} value={p.vigenteDesde} onChange={(e) => set({ vigenteDesde: e.target.value })} />
        </FormField>
        <FormField label="Vigente hasta" ayuda="Vacío = sin vencimiento">
          <StyledInput type="date" disabled={!editable} value={p.vigenteHasta} onChange={(e) => set({ vigenteHasta: e.target.value })} />
        </FormField>
      </div>
      <FormField label="Fundamento técnico" required>
        <textarea disabled={!editable} rows={2} value={p.fundamento} onChange={(e) => set({ fundamento: e.target.value })} className={`${inputBaseClasses} resize-y`} />
      </FormField>
      {p.estado === "borrador" && !puedeEditar && <Aviso tono="info" titulo={`${motivoSinRol(rolesEdicion)} para editar este borrador`} />}
      {p.estado === "borrador" && <AvisoParametrosPorCompletar faltantes={faltan} accion="La aprobación del perfil" />}
      {mensaje && <Aviso tono={mensaje.tono} titulo={mensaje.texto} />}
      <div className="flex flex-wrap gap-2">
        {p.estado === "borrador" ? (
          <>
            <button type="button" onClick={guardar} disabled={!editable} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine">
              <Save className="w-4 h-4" /> Guardar borrador
            </button>
            <button
              type="button"
              disabled={!puedeAprobar || faltan.length > 0}
              title={!puedeAprobar ? motivoSinRol(def.rolesAprobacion) : faltan.length ? "Parámetros por completar" : undefined}
              onClick={aprobar}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gold text-white text-sm font-bold border border-gold-dark disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200"
            >
              <BadgeCheck className="w-4 h-4" /> Aprobar
            </button>
            {!puedeAprobar && <p className="w-full text-xs font-bold text-amber-900">{motivoSinRol(def.rolesAprobacion)} para aprobar.</p>}
          </>
        ) : (
          <button
            type="button"
            onClick={versionNueva}
            disabled={!puedeEditar}
            title={puedeEditar ? undefined : motivoSinRol(rolesEdicion)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-50"
          >
            <CopyPlus className="w-4 h-4" /> Crear nueva versión (v{p.version + 1})
          </button>
        )}
      </div>
    </div>
  );
}

/** Duración en horas y minutos; se guarda en minutos (texto). */
export function CampoDuracion({ valor, onCambiar, deshabilitado }: { valor: string; onCambiar: (v: string) => void; deshabilitado?: boolean }) {
  const total = /^\d+$/.test(valor.trim()) ? Number(valor) : null;
  const [h, setH] = useState(total === null ? "" : String(Math.floor(total / 60)));
  const [m, setM] = useState(total === null ? "" : String(total % 60));
  const actualizar = (hh: string, mm: string) => {
    setH(hh);
    setM(mm);
    if (hh.trim() === "" && mm.trim() === "") return onCambiar("");
    const nh = hh.trim() === "" ? 0 : Number(hh);
    const nm = mm.trim() === "" ? 0 : Number(mm);
    if (!Number.isInteger(nh) || !Number.isInteger(nm) || nh < 0 || nm < 0 || nm > 59) return onCambiar("x");
    onCambiar(String(nh * 60 + nm));
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="grid grid-cols-2 gap-2">
        <NumeroInput disabled={deshabilitado} unidad="h" value={h} onChange={(v) => actualizar(v, m)} placeholder="—" />
        <NumeroInput disabled={deshabilitado} unidad="min" value={m} onChange={(v) => actualizar(h, v)} placeholder="—" />
      </div>
      {total !== null && <span className="text-xs font-medium text-slate-500">= {total} min</span>}
    </div>
  );
}

/** Lista de perfiles de un tipo: crear, abrir y editar o aprobar. */
export function SeccionPerfiles({ def }: { def: DefinicionPerfil }) {
  const actuando = useActuando();
  const [perfiles, setPerfiles] = useState<PerfilParametros[]>(() => getPerfiles().filter((p) => p.tipo === def.tipo));
  const [abierto, setAbierto] = useState<string | null>(null);
  const recargar = () => setPerfiles(getPerfiles().filter((p) => p.tipo === def.tipo));
  const rolesEdicion = def.rolesEdicion ?? def.rolesAprobacion;
  const puedeCrear = !!actuando && puede(actuando.usuario.roles, rolesEdicion);
  const lista = [...perfiles].sort((a, b) => a.codigo.localeCompare(b.codigo) || b.version - a.version);
  return (
    <div className="flex flex-col gap-3">
      {def.descripcion && <p className="text-sm font-medium text-slate-600">{def.descripcion}</p>}
      <button
        type="button"
        disabled={!puedeCrear}
        title={puedeCrear ? undefined : motivoSinRol(rolesEdicion)}
        onClick={() => {
          const ahora = new Date().toISOString();
          const p = nuevoBorrador(def, getPerfiles(), { variedad: "", productoId: "", etapa: "" }, firmaActiva(), ahora);
          guardarBorradorPerfil(p, ahora);
          recargar();
          setAbierto(p.id);
        }}
        className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
      >
        <Plus className="w-4 h-4" /> Nuevo perfil
      </button>
      {!puedeCrear && <p className="text-xs font-medium text-slate-500">{motivoSinRol(rolesEdicion)} para crear o editar; aprueba {def.rolesAprobacion.join(" o ")}.</p>}
      {lista.length === 0 ? (
        <p className="text-sm font-medium text-slate-500">Aún no hay perfiles.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {lista.map((p) => (
            <li key={p.id} className="p-3">
              <button type="button" onClick={() => setAbierto(abierto === p.id ? null : p.id)} className="w-full flex flex-wrap items-center gap-2 text-left text-sm font-bold text-marine">
                <span className="font-mono">
                  {p.codigo} v{p.version}
                </span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700">{NOMBRE_ESTADO_PERFIL[p.estado]}</span>
                <EtiquetaDemo de={p} />
                <span className="text-xs font-medium text-slate-500">{[p.alcance.variedad, p.alcance.etapa].filter(Boolean).join(" · ") || "Sin alcance"}</span>
              </button>
              {abierto === p.id && (
                <div className="mt-3">
                  <EditorPerfil
                    key={p.id + p.updatedAt}
                    def={def}
                    inicial={p}
                    onCambio={(nuevo) => {
                      recargar();
                      setAbierto(nuevo.id);
                    }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
