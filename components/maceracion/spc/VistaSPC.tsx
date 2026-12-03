"use client";
// ============================================================
// Vista de Calidad · Seguimiento SPC (Figura 9 de la guía): filtros,
// serie, lotes válidos, cartas I y MR, señales, exportar, importar y
// «Calcular seguimiento» (límites fijos con versiones).
// ============================================================
import React, { useState } from "react";
import Link from "next/link";
import { Calculator, FileUp, LineChart, Siren } from "lucide-react";
import { getElemento } from "@/lib/catalogos/almacen";
import { ACCIONES, motivoSinRol, puede } from "@/lib/config/permisos";
import { useActuando, usuarioRegistro } from "@/lib/demo/usuarios";
import { getMaceraciones } from "@/lib/maceracion/almacen";
import {
  COLUMNAS_SPC,
  MARCA_DEMO_SPC,
  MINIMO_PRELIMINAR,
  NOMBRE_SERIE,
  NOTA_LIMITES,
  TODOS,
  UNIDAD_SERIE,
  anularExclusion,
  avisoMezcla,
  calcularLimites,
  calcularSeguimiento,
  claveFiltros,
  esPosterior,
  exclusionesDeVersion,
  excluir,
  filasDeFichas,
  filasDeHistoricos,
  filtrar,
  filtroInicial,
  getExclusiones,
  getHistoricos,
  getImportaciones,
  getSenales,
  getVersionesSPC,
  guardarPorId,
  opcionesFiltros,
  puntosSerie,
  quitarImportacion,
  senalesARevisar,
  reemplazarExclusiones,
  reemplazarImportaciones,
  reemplazarVersionesSPC,
  senales as detectarSenales,
  versionVigente,
  type FilaExportSPC,
  type FiltrosSPC,
  type PuntoSPC,
  type RevisionSenal,
  type SerieSPC,
} from "@/lib/maceracion/spc";
import { textoFechaHora } from "@/lib/maceracion/tiempo";
import { formatear } from "@/lib/recepcion/validacion";
import { BotonCSV } from "@/components/operacion/Basicos";
import { Aviso, FormField, SectionCard, inputBaseClasses } from "@/components/recepcion/WizardUI";
import { localDeISO } from "@/components/operacion/Datos";
import { CartaControl, type PuntoCarta } from "./CartaControl";
import { DialogoRecalcular, DialogoSenal, DialogoTexto, ImportarCSV, ListaSenales } from "./Paneles";

const nombreCat = (c: "campanias" | "productos", id: string) => getElemento(c, id)?.nombre ?? "";

function cargar() {
  const importaciones = getImportaciones();
  return {
    filas: [...filasDeFichas(getMaceraciones(), nombreCat), ...filasDeHistoricos(getHistoricos(), importaciones)],
    importaciones,
    versiones: getVersionesSPC(),
    exclusiones: getExclusiones(),
    senales: getSenales(),
  };
}

export function VistaSPC() {
  const [rev, setRev] = useState(0);
  const [filtros, setFiltros] = useState<FiltrosSPC>(() => filtroInicial(cargar().filas));
  const [serie, setSerie] = useState<SerieSPC>("duracion");
  // Los mensajes viven aquí: «recargar» vuelve a montar el contenido.
  const [mensaje, setMensaje] = useState<{ ok: string | null; error: string | null }>({ ok: null, error: null });
  return (
    <Contenido
      key={rev}
      filtros={filtros}
      setFiltros={(f) => {
        setFiltros(f);
        setMensaje({ ok: null, error: null });
      }}
      serie={serie}
      setSerie={(x) => {
        setSerie(x);
        setMensaje({ ok: null, error: null });
      }}
      mensaje={mensaje}
      setMensaje={setMensaje}
      recargar={() => setRev((r) => r + 1)}
    />
  );
}

type Dialogo =
  | { tipo: "recalcular" }
  | { tipo: "excluir"; p: PuntoSPC }
  | { tipo: "reincluir"; id: string; codigo: string }
  | { tipo: "quitar"; id: string; archivo: string }
  | { tipo: "senal" }
  | { tipo: "importar" }
  | null;

function Contenido({
  filtros,
  setFiltros,
  serie,
  setSerie,
  mensaje,
  setMensaje,
  recargar,
}: {
  filtros: FiltrosSPC;
  setFiltros: (f: FiltrosSPC) => void;
  serie: SerieSPC;
  setSerie: (s: SerieSPC) => void;
  mensaje: { ok: string | null; error: string | null };
  setMensaje: (m: { ok: string | null; error: string | null }) => void;
  recargar: () => void;
}) {
  const actuando = useActuando();
  const calidad = !!actuando && puede(actuando.usuario.roles, ACCIONES.spcMac);
  const [d] = useState(cargar);
  const [dialogo, setDialogo] = useState<Dialogo>(null);
  const { ok, error } = mensaje;
  const setError = (e: string) => setMensaje({ ok: null, error: e });

  const op = opcionesFiltros(d.filas);
  const filas = filtrar(d.filas, filtros);
  const puntos = puntosSerie(filas, serie, d.exclusiones);
  const clave = claveFiltros(serie, filtros);
  const version = versionVigente(d.versiones, clave);
  const vivo = calcularLimites(puntos);
  const limites = version ? version.limites : vivo.limites;
  const sen = detectarSenales(puntos, limites);
  const conSenal = (c: string, carta: "I" | "MR") => sen.some((s) => s.clave === c && s.carta === carta);
  const validos = puntos.filter((p) => p.incluido).length;
  const demo = puntos.some((p) => p.incluido && p.fila.demo) || !!version?.demo;
  const mezcla = avisoMezcla(filas);
  const unidad = UNIDAD_SERIE[serie];
  const dec = serie === "duracion" ? 1 : 2;
  const corte = version ? puntos.findIndex((p) => esPosterior(version, p)) : -1;
  const exclusionesActivas = d.exclusiones.filter((e) => e.serie === serie && !e.anulada);
  const senalesSerie = d.senales.filter((s) => s.serie === serie);

  const aCarta = (p: PuntoSPC, carta: "I" | "MR"): PuntoCarta => ({
    codigo: p.fila.codigo,
    detalle: [p.fila.lote, p.fila.inicio.replace("T", " "), p.fila.origen === "app" ? "ficha de la app" : "histórico importado", p.fila.demo ? "DEMO" : "", !p.incluido ? p.motivo ?? "" : ""].filter(Boolean).join(" · "),
    valor: carta === "I" ? p.x : p.mr,
    incluido: carta === "I" ? p.incluido : p.mr !== null,
    senal: conSenal(p.fila.clave, carta),
    posterior: esPosterior(version, p),
  });

  const filasExport: FilaExportSPC[] = puntos.map((p) => ({
    p,
    serie,
    limites,
    version: version?.numero ?? null,
    senal: sen
      .filter((s) => s.clave === p.fila.clave)
      .map((s) => `${s.carta} > ${s.limite}`)
      .join(", "),
  }));

  function hecho(texto: string) {
    setMensaje({ ok: texto, error: null });
    recargar();
  }

  function calcular(motivo: string, revision: Pick<RevisionSenal, "clave" | "decision" | "texto">[] = []) {
    try {
      const por = usuarioRegistro();
      const ahora = new Date().toISOString();
      const v = calcularSeguimiento(serie, filtros, puntos, d.versiones, motivo, por, ahora, revision);
      const ex = exclusionesDeVersion(v, puntos, por, ahora);
      if (ex.length) {
        const ge = guardarPorId(getExclusiones(), ex, reemplazarExclusiones);
        if (!ge.ok) return setError(ge.error);
      }
      const g = guardarPorId(getVersionesSPC(), [v], reemplazarVersionesSPC);
      if (!g.ok) return setError(g.error);
      setDialogo(null);
      const cuenta = (d: RevisionSenal["decision"]) => v.senalesRevisadas?.filter((r) => r.decision === d).length ?? 0;
      const ex1 = cuenta("excluir");
      const ma1 = cuenta("mantener");
      const rev = v.senalesRevisadas?.length ? ` Señales revisadas: ${ex1} ${ex1 === 1 ? "excluida" : "excluidas"} por causa asignable, ${ma1} ${ma1 === 1 ? "mantenida" : "mantenidas"} con justificación.` : "";
      hecho(`Límites guardados (versión ${v.numero}, n = ${v.limites.n}). Los lotes nuevos se comparan contra ellos.${rev}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo calcular");
      setDialogo(null);
    }
  }

  const sel = (etiqueta: string, valor: string, opciones: string[], cambiar: (v: string) => void) => (
    <FormField label={etiqueta}>
      <select aria-label={etiqueta} value={valor} onChange={(e) => cambiar(e.target.value)} className={`${inputBaseClasses} py-2!`}>
        <option value={TODOS}>Todos</option>
        {opciones.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </FormField>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-[11px] font-black uppercase tracking-wider text-gold-dark">Calidad · SPC</p>
        <h1 className="text-2xl font-black text-marine">Seguimiento estadístico de los lotes</h1>
        <p className="text-sm font-medium text-slate-500">Cartas I-MR independientes para duración y metanol. Acceso de consulta; no es un requisito para terminar una maceración.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {sel("Campaña", filtros.campania, op.campanias, (v) => setFiltros({ ...filtros, campania: v }))}
        {sel("Producto", filtros.producto, op.productos, (v) => setFiltros({ ...filtros, producto: v }))}
        {sel("Perfil y versión", filtros.perfil, op.perfiles, (v) => setFiltros({ ...filtros, perfil: v }))}
      </div>
      {mezcla && <Aviso tono="alerta" titulo={mezcla} />}

      <SectionCard title="Cartas de control" subtitle={NOMBRE_SERIE[serie]} icon={LineChart}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Serie">
              <select aria-label="Serie" value={serie} onChange={(e) => setSerie(e.target.value as SerieSPC)} className={`${inputBaseClasses} py-2!`}>
                <option value="duracion">{NOMBRE_SERIE.duracion}</option>
                <option value="metanol">{NOMBRE_SERIE.metanol} · solo validados</option>
              </select>
            </FormField>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-bold text-marine-light">Lotes válidos</span>
              <p className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-marine">
                {validos} de {puntos.length}
                {demo && <span className="ml-2 text-xs font-black text-fuchsia-800">{MARCA_DEMO_SPC}</span>}
              </p>
            </div>
          </div>

          {version ? (
            <Aviso tono="info" titulo={`Límites fijos · versión ${version.numero} (n = ${version.limites.n}, MR medio ${formatear(version.limites.mrMedio, 2, 0)} ${unidad})`}>
              Guardados el {textoFechaHora(localDeISO(version.fecha))} por {version.por.nombre}
              {version.motivo ? ` · motivo: ${version.motivo}` : ""}. Los lotes posteriores se comparan contra estos límites hasta que Calidad recalcule con motivo.
              {version.demo ? ` ${MARCA_DEMO_SPC}.` : ""}
            </Aviso>
          ) : vivo.limites ? (
            <Aviso tono="alerta" titulo="Límites en vivo (sin guardar): use «Calcular seguimiento» para fijarlos" />
          ) : (
            <Aviso tono="alerta" titulo={vivo.motivo ?? "Sin límites"} />
          )}
          {limites && validos < MINIMO_PRELIMINAR && <Aviso tono="alerta" titulo={`Menos de ${MINIMO_PRELIMINAR} lotes válidos: límites solo exploratorios`} />}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CartaControl
              titulo={`Carta I · ${serie === "duracion" ? "duración individual" : "metanol individual"}`}
              subtitulo={`${unidad} · LC = media; LSC/LIC = media ± 2,66 · MR medio`}
              puntos={puntos.map((p) => aCarta(p, "I"))}
              limites={limites?.I ?? null}
              unidad={unidad}
              decimales={dec}
              corte={corte}
            />
            <CartaControl
              titulo="Carta MR · rango móvil"
              subtitulo={`${unidad} · |xᵢ − xᵢ₋₁| entre lotes válidos consecutivos; LSC = 3,267 · MR medio`}
              puntos={puntos.map((p) => aCarta(p, "MR"))}
              limites={limites?.MR ?? null}
              unidad={unidad}
              decimales={dec}
              corte={corte}
            />
          </div>

          <div className="flex flex-wrap gap-2 items-center">
            <button type="button" disabled={!calidad || !puntos.length} title={calidad ? undefined : motivoSinRol(ACCIONES.spcMac)} onClick={() => setDialogo({ tipo: "senal" })} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-40">
              <Siren className="w-4 h-4" /> Registrar señal
            </button>
            <BotonCSV nombre={`spc-${serie}`} columnas={COLUMNAS_SPC} filas={filasExport} etiqueta="Exportar datos" />
            <button type="button" disabled={!calidad} title={calidad ? undefined : motivoSinRol(ACCIONES.spcMac)} onClick={() => setDialogo({ tipo: "importar" })} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-bold text-marine disabled:opacity-40">
              <FileUp className="w-4 h-4" /> Importar CSV
            </button>
            <button
              type="button"
              disabled={!calidad || !vivo.limites}
              title={!calidad ? motivoSinRol(ACCIONES.spcMac) : vivo.motivo ?? undefined}
              onClick={() => (version ? setDialogo({ tipo: "recalcular" }) : calcular(""))}
              className="sm:ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-marine text-white text-sm font-bold disabled:bg-slate-200 disabled:text-slate-500"
            >
              <Calculator className="w-4 h-4" /> {version ? "Recalcular seguimiento" : "Calcular seguimiento"}
            </button>
          </div>
          {!calidad && <p className="text-xs font-bold text-amber-900">{motivoSinRol(ACCIONES.spcMac)} para importar, excluir, guardar límites y registrar señales.</p>}
          {ok && <Aviso tono="ok" titulo={ok} />}
          {error && <Aviso tono="error" titulo={error} />}
          <p className="text-xs text-slate-500">{NOTA_LIMITES} Una carta dentro de límites no demuestra conformidad. Revise primero la carta MR.</p>
        </div>
      </SectionCard>

      <SectionCard title="Señales" subtitle="Regla: punto fuera de LSC o LIC (cartas I y MR)" icon={Siren}>
        <ListaSenales detectadas={sen} registradas={senalesSerie} calidad={calidad} onCambio={hecho} onError={setError} />
      </SectionCard>

      <SectionCard title="Datos de la serie" subtitle="Una observación por lote, por orden de inicio; los faltantes no se rellenan" icon={LineChart}>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Lote</th>
                <th className="px-3 py-2">Inicio</th>
                <th className="px-3 py-2 text-right">Valor ({unidad})</th>
                <th className="px-3 py-2 text-right">MR</th>
                <th className="px-3 py-2">Estado</th>
                <th className="px-3 py-2">Origen</th>
                {calidad && <th className="px-3 py-2" />}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {puntos.map((p, i) => {
                const ex = exclusionesActivas.find((e) => e.clave === p.fila.clave);
                return (
                  <tr key={p.fila.clave} className={p.incluido ? "" : "bg-slate-50 text-slate-500"}>
                    <td className="px-3 py-2 tabular-nums">{i + 1}</td>
                    <td className="px-3 py-2 font-bold text-marine whitespace-nowrap">
                      {p.fila.origen === "app" ? <Link href={`/maceracion/${encodeURIComponent(p.fila.clave.slice(4))}`} className="hover:underline">{p.fila.codigo}</Link> : p.fila.codigo}
                      <span className="block font-medium text-slate-500">{p.fila.lote}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap tabular-nums">{p.fila.inicio.replace("T", " ")}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-bold">
                      {p.x === null ? "—" : formatear(p.x, 2, 0)}
                      {serie === "duracion" && p.x !== null && <span className="block font-medium text-slate-500">{formatear(p.x / 60, 2, 2)} h</span>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{p.mr === null ? "—" : formatear(p.mr, 2, 0)}</td>
                    <td className="px-3 py-2">
                      {p.incluido ? (
                        sen.some((s) => s.clave === p.fila.clave) ? <span className="font-bold text-red-700">Incluido · señal</span> : "Incluido"
                      ) : (
                        <span>{p.motivo?.startsWith("Excluido") ? p.motivo : `Excluido: ${p.motivo}`}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {p.fila.origen === "app" ? "Ficha" : "Histórico"}
                      {p.fila.demo && <span className="ml-1 text-[10px] font-black text-fuchsia-800">DEMO</span>}
                    </td>
                    {calidad && (
                      <td className="px-3 py-2 whitespace-nowrap">
                        {ex ? (
                          <button type="button" onClick={() => setDialogo({ tipo: "reincluir", id: ex.id, codigo: p.fila.codigo })} className="text-xs font-bold text-marine hover:underline">
                            Reincluir
                          </button>
                        ) : p.incluido ? (
                          <button type="button" onClick={() => setDialogo({ tipo: "excluir", p })} className="text-xs font-bold text-red-700 hover:underline">
                            Excluir
                          </button>
                        ) : null}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!puntos.length && <p className="mt-2 text-sm text-slate-500">No hay lotes con fin físico ni históricos para estos filtros.</p>}
      </SectionCard>

      <SectionCard title="Versiones e importaciones" subtitle="Se conservan; no se recalcula para ocultar señales" icon={Calculator}>
        <div className="flex flex-col gap-4">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] font-black uppercase tracking-wider text-slate-500 bg-slate-50">
                  <th className="px-3 py-2">Versión</th>
                  <th className="px-3 py-2">Serie y filtros</th>
                  <th className="px-3 py-2 text-right">n</th>
                  <th className="px-3 py-2">I: LIC · LC · LSC</th>
                  <th className="px-3 py-2">MR: LC · LSC</th>
                  <th className="px-3 py-2">Quién, cuándo y motivo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {d.versiones.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-2 text-slate-500">
                      Aún no se guardó ningún cálculo.
                    </td>
                  </tr>
                )}
                {[...d.versiones]
                  .sort((a, b) => b.fecha.localeCompare(a.fecha))
                  .map((v) => (
                    <tr key={v.id} className={v.clave === clave ? "font-medium" : "text-slate-500"}>
                      <td className="px-3 py-2 font-bold whitespace-nowrap">
                        v{v.numero}
                        {v.clave === clave && v.id === version?.id && <span className="block text-[10px] text-emerald-700">vigente</span>}
                        {v.demo && <span className="block text-[10px] font-black text-fuchsia-800">DEMO</span>}
                      </td>
                      <td className="px-3 py-2">
                        {NOMBRE_SERIE[v.serie]} · {v.filtros.campania || "todas las campañas"} · {v.filtros.producto || "todos los productos"} · {v.filtros.perfil || "todos los perfiles"}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{v.limites.n}</td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                        {formatear(v.limites.I.lic, 1, 1)} · {formatear(v.limites.I.lc, 1, 1)} · {formatear(v.limites.I.lsc, 1, 1)}
                      </td>
                      <td className="px-3 py-2 tabular-nums whitespace-nowrap">
                        {formatear(v.limites.MR.lc, 1, 1)} · {formatear(v.limites.MR.lsc, 1, 1)}
                      </td>
                      <td className="px-3 py-2">
                        {v.por.nombre} · {textoFechaHora(localDeISO(v.fecha))}
                        {v.motivo ? ` · ${v.motivo}` : ""}
                        {v.senalesRevisadas?.map((r) => (
                          <span key={r.clave} className="block text-[11px]">
                            <span className="font-bold text-red-700">Señal</span> {r.codigo} ({r.detalle}): {r.decision === "excluir" ? "excluida · causa asignable" : "mantenida · justificación"}: {r.texto}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-sm font-bold text-marine-light">Importaciones de históricos</p>
            {d.importaciones.length === 0 ? (
              <p className="text-sm text-slate-500">Sin importaciones.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-slate-100 rounded-xl border border-slate-200">
                {d.importaciones.map((i) => (
                  <li key={i.id} className="px-3 py-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
                    <span className="font-bold text-marine">{i.archivo}</span>
                    <span className="text-slate-600">
                      {i.filas} filas · {i.por.nombre} · {textoFechaHora(localDeISO(i.fecha))}
                    </span>
                    {i.demo && <span className="text-[10px] font-black text-fuchsia-800">{MARCA_DEMO_SPC}</span>}
                    {i.quitada ? (
                      <span className="text-xs font-bold text-red-700">Quitada · {i.quitada.motivo}</span>
                    ) : (
                      calidad && (
                        <button type="button" onClick={() => setDialogo({ tipo: "quitar", id: i.id, archivo: i.archivo })} className="ml-auto text-xs font-bold text-red-700 hover:underline">
                          Quitar importación
                        </button>
                      )
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </SectionCard>

      <Link href="/maceracion" className="self-start text-sm font-bold text-slate-500 hover:text-marine">
        ‹ Volver al listado
      </Link>

      {dialogo?.tipo === "recalcular" && (
        <DialogoRecalcular numero={version?.numero ?? 0} pendientes={senalesARevisar(puntos, version)} onConfirmar={calcular} onCancelar={() => setDialogo(null)} />
      )}
      {dialogo?.tipo === "excluir" && (
        <DialogoTexto
          titulo={`Excluir ${dialogo.p.fila.codigo} de la serie`}
          descripcion="Sale del cálculo y corta el MR. La exclusión queda registrada con su motivo y se puede revertir."
          etiqueta="Motivo de la exclusión"
          confirmar="Excluir"
          onConfirmar={(motivo) => {
            try {
              const g = guardarPorId(getExclusiones(), [excluir(dialogo.p, serie, motivo, usuarioRegistro(), new Date().toISOString())], reemplazarExclusiones);
              setDialogo(null);
              if (g.ok) hecho(`${dialogo.p.fila.codigo} excluido.`);
              else setError(g.error);
            } catch (e) {
              setError(e instanceof Error ? e.message : "No se pudo excluir");
            }
          }}
          onCancelar={() => setDialogo(null)}
        />
      )}
      {dialogo?.tipo === "reincluir" && (
        <DialogoTexto
          titulo={`Reincluir ${dialogo.codigo}`}
          descripcion="La exclusión se anula (queda en el registro)."
          etiqueta="Motivo"
          confirmar="Reincluir"
          onConfirmar={(motivo) => {
            const e = d.exclusiones.find((x) => x.id === dialogo.id);
            if (!e) return setDialogo(null);
            try {
              const g = guardarPorId(getExclusiones(), [anularExclusion(e, motivo, usuarioRegistro(), new Date().toISOString())], reemplazarExclusiones);
              setDialogo(null);
              if (g.ok) hecho(`${dialogo.codigo} vuelve a la serie.`);
              else setError(g.error);
            } catch (er) {
              setError(er instanceof Error ? er.message : "No se pudo reincluir");
            }
          }}
          onCancelar={() => setDialogo(null)}
        />
      )}
      {dialogo?.tipo === "quitar" && (
        <DialogoTexto
          titulo={`Quitar la importación «${dialogo.archivo}»`}
          descripcion="Sus filas dejan de usarse en las cartas; la importación queda registrada como quitada."
          etiqueta="Motivo"
          confirmar="Quitar importación"
          onConfirmar={(motivo) => {
            const i = d.importaciones.find((x) => x.id === dialogo.id);
            if (!i) return setDialogo(null);
            try {
              const g = guardarPorId(getImportaciones(), [quitarImportacion(i, motivo, usuarioRegistro(), new Date().toISOString())], reemplazarImportaciones);
              setDialogo(null);
              if (g.ok) hecho(`Importación «${dialogo.archivo}» quitada.`);
              else setError(g.error);
            } catch (er) {
              setError(er instanceof Error ? er.message : "No se pudo quitar");
            }
          }}
          onCancelar={() => setDialogo(null)}
        />
      )}
      {dialogo?.tipo === "senal" && (
        <DialogoSenal
          serie={serie}
          puntos={puntos}
          detectadas={sen}
          versionId={version?.id ?? ""}
          onCancelar={() => setDialogo(null)}
          onHecho={(t) => {
            setDialogo(null);
            hecho(t);
          }}
        />
      )}
      {dialogo?.tipo === "importar" && (
        <ImportarCSV
          onCancelar={() => setDialogo(null)}
          onHecho={(t) => {
            setDialogo(null);
            hecho(t);
          }}
        />
      )}
    </div>
  );
}
