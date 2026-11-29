"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight, Container, Gauge, Package, SlidersHorizontal, Table2, Wrench } from "lucide-react";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import type { RolUsuario } from "@/lib/config/roles";
import { useActuando } from "@/lib/demo/usuarios";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";

const SECCIONES: { href: string; titulo: string; texto: string; icono: React.ElementType; edita: readonly RolUsuario[] | null }[] = [
  { href: "/configuracion/tanques", titulo: "Tanques", texto: "Capacidad nominal y límite real de trabajo (Anexo C), contenido y lotes, movimientos.", icono: Container, edita: ACCIONES.editarTanques },
  { href: "/configuracion/equipos", titulo: "Equipos", texto: "Bombas, mangueras, prensas, mezcladoras… con limpieza, mantenimiento, calibración y prueba de alarma vigentes.", icono: Wrench, edita: ACCIONES.editarEquipos },
  { href: "/configuracion/instrumentos", titulo: "Instrumentos", texto: "Termómetros, pH-metros, balanzas, micropipetas y contadores con su verificación vigente.", icono: Gauge, edita: ACCIONES.editarInstrumentos },
  { href: "/configuracion/productos", titulo: "Productos y campañas", texto: "Catálogo simple de productos y campañas.", icono: Package, edita: ACCIONES.editarProductos },
  { href: "/configuracion/perfiles", titulo: "Perfiles de parámetros", texto: "Perfiles versionados (borrador, aprobado, obsoleto). Cada módulo agrega su tipo.", icono: SlidersHorizontal, edita: null },
  { href: "/configuracion/trituracion", titulo: "Tabla de gaps (Trituración)", texto: "Versiones aprobadas de la tabla estándar y comprobaciones del Registro D.", icono: Table2, edita: ACCIONES.aprobarGaps },
];

export default function ConfiguracionPage() {
  const actuando = useActuando();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/inicio" volverTexto="Inicio" titulo="Configuración" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-4">
        <div>
          <h1 className="text-2xl font-black text-marine">Configuración</h1>
          <p className="text-sm font-medium text-slate-500">Catálogos y parámetros del modelo. Todos pueden consultar; editar depende del rol.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SECCIONES.map((s) => {
            const puedeEditar = !s.edita || (!!actuando && puede(actuando.usuario.roles, s.edita));
            return (
              <Link key={s.href} href={s.href} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-gold">
                <s.icono className="w-6 h-6 text-marine shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-base font-black text-marine">{s.titulo}</p>
                  <p className="text-sm font-medium text-slate-600">{s.texto}</p>
                  {s.edita && (
                    <p className={`mt-1 text-[11px] font-bold ${puedeEditar ? "text-emerald-700" : "text-slate-500"}`}>
                      {puedeEditar ? "Puede editar" : `Solo consulta · ${motivoSinRol(s.edita)} para editar`}
                    </p>
                  )}
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 mt-1" />
              </Link>
            );
          })}
        </div>
      </main>
    </div>
  );
}
