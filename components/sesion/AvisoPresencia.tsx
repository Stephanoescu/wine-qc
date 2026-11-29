"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Users } from "lucide-react";
import { conflictoDe } from "@/lib/sync/cola";
import { useSync } from "@/lib/sync/motor";
import { useSesion } from "@/lib/sesion/estado";
import { supabaseConfigurado } from "@/lib/supabase/config";
import { supabaseNavegador } from "@/lib/supabase/navegador";
import type { Coleccion } from "@/lib/sync/colecciones";

/** Nombres de las otras personas que tienen abierto el mismo registro (Supabase Realtime, presencia). */
function usePresencia(coleccion: Coleccion, id: string): string[] {
  const sesion = useSesion();
  const usuarioId = sesion.usuario?.id ?? null;
  const nombre = sesion.usuario?.nombre ?? "";
  const [otros, setOtros] = useState<string[]>([]);

  useEffect(() => {
    if (!usuarioId || !supabaseConfigurado()) return;
    const sb = supabaseNavegador();
    const canal = sb.channel(`presencia:${coleccion}:${id}`, { config: { presence: { key: usuarioId } } });
    canal
      .on("presence", { event: "sync" }, () => {
        const estado = canal.presenceState<{ nombre: string }>();
        const nombres = Object.entries(estado)
          .filter(([clave]) => clave !== usuarioId)
          .map(([, metas]) => metas[0]?.nombre ?? "Otro usuario");
        setOtros([...new Set(nombres)]);
      })
      .subscribe((estado) => {
        if (estado === "SUBSCRIBED") void canal.track({ nombre });
      });
    return () => {
      void sb.removeChannel(canal);
    };
  }, [coleccion, id, usuarioId, nombre]);

  return usuarioId ? otros : [];
}

/** Aviso no bloqueante: «Abierto también por <usuario>». */
export function AvisoPresencia({ coleccion, id }: { coleccion: Coleccion; id: string }) {
  const otros = usePresencia(coleccion, id);
  if (otros.length === 0) return null;
  return (
    <div role="status" className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-medium text-sky-900 print:hidden">
      <Users className="w-4 h-4 mt-0.5 shrink-0" />
      <span>
        Abierto también por <strong>{otros.join(", ")}</strong>. Si ambos guardan cambios, la app avisará y podrá elegir qué conservar.
      </span>
    </div>
  );
}

/** Presencia + conflicto abierto de este registro (enlaza a Sincronización). */
export function AvisosRegistro({ coleccion, id }: { coleccion: Coleccion; id: string }) {
  const sync = useSync();
  const conflicto = sync.conflictos > 0 ? conflictoDe(coleccion, id) : null;
  return (
    <>
      <AvisoPresencia coleccion={coleccion} id={id} />
      {conflicto && (
        <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-800 print:hidden">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="flex-1">
            {conflicto.tipo === "rechazo"
              ? `El servidor no aceptó un cambio de este registro: ${conflicto.error ?? ""}`
              : "Este registro cambió en otro dispositivo. Sus cambios están guardados para que elija cuáles reaplicar."}
          </span>
          <Link href="/sincronizacion" className="underline">
            Resolver
          </Link>
        </div>
      )}
    </>
  );
}
