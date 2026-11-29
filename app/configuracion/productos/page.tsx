"use client";

import React from "react";
import { CalendarRange, Package } from "lucide-react";
import { ACCIONES } from "@/lib/config/permisos";
import { VARIEDADES_UVA } from "@/lib/config/recepcion";
import { campaniaVacia, productoVacio } from "@/lib/catalogos/nuevos";
import { useEsCliente } from "@/lib/use-es-cliente";
import { EncabezadoPagina } from "@/components/comun/EncabezadoPagina";
import { PaginaCatalogo } from "@/components/catalogos/PaginaCatalogo";
import { FormField, StyledInput, StyledSelect } from "@/components/recepcion/WizardUI";

const fecha = (f: string) => (f ? f.split("-").reverse().join("/") : "—");

export default function ProductosPage() {
  const esCliente = useEsCliente();
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <EncabezadoPagina volverHref="/configuracion" volverTexto="Configuración" titulo="Productos y campañas" />
      <main className="flex-1 max-w-5xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {esCliente ? (
          <>
            <PaginaCatalogo
              catalogo="productos"
              titulo="Productos"
              subtitulo="Catálogo simple (p. ej. «Borgoña Blanco Semiseco»)"
              icono={Package}
              roles={ACCIONES.editarProductos}
              nuevo={productoVacio}
              nombreDe={(p) => p.nombre}
              resumen={(p) => (
                <>
                  {p.variedad}
                  {p.descripcion && ` · ${p.descripcion}`}
                </>
              )}
              formulario={(p, set) => (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FormField label="Nombre" required>
                    <StyledInput value={p.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej.: Borgoña Blanco Semiseco" />
                  </FormField>
                  <FormField label="Variedad">
                    <StyledSelect value={p.variedad} onChange={(e) => set({ variedad: e.target.value })} options={VARIEDADES_UVA} />
                  </FormField>
                  <div className="sm:col-span-2">
                    <FormField label="Descripción">
                      <StyledInput value={p.descripcion} onChange={(e) => set({ descripcion: e.target.value })} />
                    </FormField>
                  </div>
                </div>
              )}
              columnasCSV={[
                { titulo: "Producto", valor: (p) => p.nombre },
                { titulo: "Variedad", valor: (p) => p.variedad },
                { titulo: "Descripción", valor: (p) => p.descripcion },
                { titulo: "Activo", valor: (p) => p.activo },
              ]}
            />
            <PaginaCatalogo
              catalogo="campanias"
              titulo="Campañas"
              subtitulo="Para filtrar las operaciones y el seguimiento"
              icono={CalendarRange}
              roles={ACCIONES.editarProductos}
              nuevo={campaniaVacia}
              nombreDe={(c) => c.nombre}
              resumen={(c) => (
                <>
                  Del {fecha(c.inicio)} al {fecha(c.fin)}
                </>
              )}
              formulario={(c, set) => (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <FormField label="Nombre" required>
                    <StyledInput value={c.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Ej.: Campaña 2026" />
                  </FormField>
                  <FormField label="Inicio" required>
                    <StyledInput type="date" value={c.inicio} onChange={(e) => set({ inicio: e.target.value })} />
                  </FormField>
                  <FormField label="Fin">
                    <StyledInput type="date" value={c.fin} onChange={(e) => set({ fin: e.target.value })} />
                  </FormField>
                </div>
              )}
              columnasCSV={[
                { titulo: "Campaña", valor: (c) => c.nombre },
                { titulo: "Inicio", valor: (c) => c.inicio },
                { titulo: "Fin", valor: (c) => c.fin },
                { titulo: "Activa", valor: (c) => c.activo },
              ]}
            />
          </>
        ) : (
          <p className="text-marine font-bold text-center py-20">Cargando...</p>
        )}
      </main>
    </div>
  );
}
