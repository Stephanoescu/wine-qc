"use client";

import { SelectorUsuario } from "@/components/demo/SelectorUsuario";
import { CentroAvisos } from "@/components/maceracion/Avisos";
import React from "react";
import Link from "next/link";
import {
  ClipboardList,
  BarChart3,
  ArrowRight,
  ArrowRightLeft,
  Cog,
  FlaskConical,
  Hourglass,
  Settings2,
  ShieldCheck,
} from "lucide-react";

interface ProcedimientoCardProps {
  href: string;
  icon: React.ElementType;
  title: string;
  description: string;
  badge?: string;
  primary?: boolean;
  disabled?: boolean;
}

function ProcedimientoCard({
  href,
  icon: Icon,
  title,
  description,
  badge,
  primary,
  disabled,
}: ProcedimientoCardProps) {
  const content = (
    <div
      className={`group relative flex flex-col gap-5 p-7 rounded-2xl border transition-all duration-300 h-full ${
        disabled
          ? "opacity-60 cursor-not-allowed bg-slate-100 border-slate-200"
          : primary
          ? "bg-marine text-white border-marine-light hover:border-gold hover:scale-[1.02] hover:shadow-[0_10px_30px_rgba(17,41,76,0.15)] cursor-pointer"
          : "bg-white border-slate-200 hover:border-gold hover:scale-[1.02] hover:shadow-lg cursor-pointer"
      }`}
    >
      {badge && (
        <span className={`absolute top-4 right-4 text-xs font-bold px-2.5 py-1 rounded-full ${
          primary ? "bg-gold text-white" : "bg-gold/15 text-gold-dark border border-gold/30"
        }`}>
          {badge}
        </span>
      )}
      <div className={`flex items-center justify-center w-14 h-14 rounded-xl border ${
        disabled ? "bg-slate-200 border-slate-300 text-slate-400"
        : primary ? "bg-marine-light border-marine-light/50 text-gold-light"
        : "bg-slate-50 border-slate-200 text-marine group-hover:border-gold group-hover:text-gold group-hover:bg-gold/5"
      } transition-colors`}>
        <Icon className="w-7 h-7" strokeWidth={1.5} />
      </div>
      <div className="flex flex-col gap-2 flex-1">
        <h3 className={`text-lg font-bold leading-snug ${disabled ? "text-slate-500" : primary ? "text-white" : "text-marine"}`}>
          {title}
        </h3>
        <p className={`text-sm leading-relaxed ${disabled ? "text-slate-400" : primary ? "text-white/70" : "text-slate-500"}`}>
          {description}
        </p>
      </div>
      {!disabled && (
        <div className={`flex items-center gap-2 text-sm font-semibold transition-colors mt-auto ${
          primary ? "text-gold group-hover:text-gold-light" : "text-marine group-hover:text-gold"
        }`}>
          Iniciar
          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
        </div>
      )}
      {disabled && (
        <p className="text-xs text-slate-400 mt-auto font-medium">Próximamente</p>
      )}
    </div>
  );

  if (disabled) return content;
  return <Link href={href} className="block h-full">{content}</Link>;
}

export default function InicioPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md sticky top-0 z-10 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo.png" alt="Logo" className="h-12 sm:h-14 w-auto object-contain" />
            <span className="hidden sm:flex flex-col leading-tight">
              <span className="text-base font-black text-marine">VitiControl-IE</span>
              <span className="text-xs font-medium text-slate-500">Viña D&apos; Los Campos</span>
            </span>
          </div>
          <Link
            href="/reportes"
            className="ml-auto flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg border border-slate-200 text-sm text-marine font-medium hover:bg-slate-50 hover:border-marine/20 transition-colors flex-shrink-0"
          >
            <BarChart3 className="w-4 h-4 text-marine-light" />
            <span className="sm:hidden">Reportes</span>
            <span className="hidden sm:inline">Ver reportes</span>
          </Link>
          <CentroAvisos />
          <SelectorUsuario />
        </div>
      </header>

      {/* Hero text with Dashboard background */}
      <div 
        className="relative border-b border-slate-200 bg-marine overflow-hidden"
      >
        <div 
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage: `url('/images/dashboard.png')`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-marine via-marine/90 to-transparent pointer-events-none" />
        
        <div className="relative max-w-5xl mx-auto px-6 py-14 flex flex-col gap-3">
          <div className="flex items-center gap-2 mb-1">
            <div className="w-1 h-5 rounded-full bg-gold" />
            <span className="text-xs font-bold tracking-widest text-gold-light uppercase">
              Procedimientos disponibles
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight">
            ¿Qué procedimiento{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-light to-white">
              deseas iniciar?
            </span>
          </h1>
          <p className="text-slate-300 max-w-lg leading-relaxed font-medium">
            Selecciona el módulo de trabajo. Los registros se guardan en este dispositivo (en el navegador), así que se
            recomienda exportar un respaldo periódicamente desde Reportes.
          </p>
        </div>
      </div>

      {/* Cards */}
      <div className="max-w-5xl mx-auto px-6 py-10 flex-1 w-full">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          <ProcedimientoCard
            href="/recepcion"
            icon={ClipboardList}
            title="Recepción y Evaluación de Uva"
            description="Identificación, pesado por jaba, muestreo, inspección con fotos y análisis de °Brix, pH y acidez. Decisión del lote: Liberado, Retenido o Rechazado."
            badge="Principal"
            primary
          />
          <ProcedimientoCard
            href="/trituracion"
            icon={Cog}
            title="Despalillado, clasificación y trituración"
            description="Recibe el lote liberado, despalilla, clasifica por cribas en G, M y P y tritura cada grupo con el gap de la tabla estándar."
            primary
          />
          <ProcedimientoCard
            href="/maceracion"
            icon={Hourglass}
            title="Maceración"
            description="Contacto pelicular controlado: perfil aprobado, reloj desde el primer contacto, alertas, controles y separación."
            badge="Nuevo"
          />
          <ProcedimientoCard
            href="/dosificacion"
            icon={FlaskConical}
            title="Dosificación de correctores de acidez"
            description="Análisis, decisión de Enología, ensayo por incrementos, orden autorizada, pesaje, incorporación y control posterior."
            badge="Nuevo"
          />
          <ProcedimientoCard
            href="/trasiego"
            icon={ArrowRightLeft}
            title="Trasiegos"
            description="Transferencia entre tanques con equipos limpios y verificados, control del aire y lecturas del contador."
            badge="Nuevo"
          />
        </div>

        {/* Configuración y Administración del modelo */}
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          <Link href="/configuracion" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-gold">
            <Settings2 className="w-5 h-5 text-marine shrink-0" />
            <span className="flex-1 text-sm font-medium text-slate-600">
              <strong className="text-marine">Configuración</strong> · tanques, equipos, instrumentos, productos, campañas y perfiles (editar según el rol)
            </span>
            <ArrowRight className="w-4 h-4 text-marine" />
          </Link>
          <Link href="/administracion" className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-gold">
            <ShieldCheck className="w-5 h-5 text-marine shrink-0" />
            <span className="flex-1 text-sm font-medium text-slate-600">
              <strong className="text-marine">Administración</strong> · usuarios de demostración, roles y datos DEMO para presentar el modelo
            </span>
            <ArrowRight className="w-4 h-4 text-marine" />
          </Link>
        </div>

        {/* Stats footer */}
        <div className="mt-12 flex flex-wrap gap-0 divide-x divide-slate-200 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          {[
            { label: "Parámetros monitoreados", value: "10" },
            { label: "Estados del lote", value: "Liberado · Retenido · Rechazado" },
            { label: "Controles", value: "6 visuales + 4 medidos" },
            { label: "Norma de referencia", value: "AWRI" },
          ].map((s) => (
            <div key={s.label} className="flex-1 min-w-[140px] px-6 py-5">
              <p className="text-lg font-bold text-marine font-mono">{s.value}</p>
              <p className="text-xs text-slate-500 mt-1 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
