"use client";

import React, { useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { usuarioRegistro } from "@/lib/demo/usuarios";
import { DEFINICIONES_PERFIL, NOMBRE_ESTADO_PERFIL, getPerfiles, guardarBorradorPerfil, nuevoBorrador, type PerfilParametros } from "@/lib/operacion/perfiles";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { EditorPerfil } from "@/components/operacion/Perfiles";
import { Aviso, SectionCard } from "@/components/recepcion/WizardUI";

export default function PerfilesPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Perfiles de parámetros" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? <Contenido /> : <p className="text-marine font-bold text-center py-20">Cargando...</p>}
      </main>
    </div>
  );
}

function Contenido() {
  const tipos = Object.values(DEFINICIONES_PERFIL);
  const [perfiles, setPerfiles] = useState<PerfilParametros[]>(() => getPerfiles());
  const [abierto, setAbierto] = useState<string | null>(null);
  const recargar = () => setPerfiles(getPerfiles());

  if (tipos.length === 0) {
    return (
      <Aviso tono="info" titulo="Aún no hay tipos de perfil">
        Los perfiles versionados son comunes a los módulos nuevos: cada módulo agrega su tipo con los parámetros de su fuente (Maceración en la Fase 2,
        Dosificación en la Fase 3 y la especificación de acidez volátil de Trasiego en la Fase 4). Cada perfil tiene código y versión, estados borrador,
        aprobado y obsoleto, y cada operación guarda la versión que usó.
      </Aviso>
    );
  }

  return (
    <>
      {tipos.map((def) => {
        const delTipo = perfiles.filter((p) => p.tipo === def.tipo).sort((a, b) => a.codigo.localeCompare(b.codigo) || b.version - a.version);
        return (
          <SectionCard key={def.tipo} title={def.nombre} subtitle={`Aprueba: ${def.rolesAprobacion.join(" o ")}`} icon={SlidersHorizontal}>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  const p = nuevoBorrador(def, getPerfiles(), { variedad: "", productoId: "", etapa: "" }, { ...usuarioRegistro(), fecha: new Date().toISOString() }, new Date().toISOString());
                  guardarBorradorPerfil(p, new Date().toISOString());
                  recargar();
                  setAbierto(p.id);
                }}
                className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-marine text-white text-sm font-bold"
              >
                <Plus className="w-4 h-4" /> Nuevo perfil
              </button>
              <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
                {delTipo.map((p) => (
                  <li key={p.id} className="p-3">
                    <button type="button" onClick={() => setAbierto(abierto === p.id ? null : p.id)} className="w-full text-left text-sm font-bold text-marine">
                      {p.codigo} v{p.version} · {NOMBRE_ESTADO_PERFIL[p.estado]}
                    </button>
                    {abierto === p.id && (
                      <div className="mt-3">
                        <EditorPerfil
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
            </div>
          </SectionCard>
        );
      })}
    </>
  );
}
