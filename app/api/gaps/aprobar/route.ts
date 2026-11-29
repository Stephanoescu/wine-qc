import { NextResponse, type NextRequest } from "next/server";
import { erroresVersion } from "@/lib/trituracion/config-gaps";
import type { VersionTablaGaps } from "@/lib/trituracion/tipos";
import { perfilDe, noAutorizado, prohibido, usuarioActual } from "@/lib/servidor/sesion";
import { supabaseAdmin } from "@/lib/servidor/supabase";
import { verificarToken } from "@/lib/servidor/tokens";
import { tokensDeFirma, validarGuardado, type Firmante } from "@/lib/sync/validacion";

/**
 * Aprueba una nueva versión de la tabla de gaps. La firma «Aprobado por» debe ser
 * de Enología o Producción/Planta (el usuario de la sesión o una cuenta verificada).
 * El número de versión lo asigna la base de datos.
 */
export async function POST(req: NextRequest) {
  const usuario = await usuarioActual();
  if (!usuario) return noAutorizado();
  if (usuario.debeCambiarContrasena) return prohibido("Cambie su contraseña temporal antes de continuar.");
  let opId = "";
  let datos: Omit<VersionTablaGaps, "version">;
  try {
    const cuerpo = (await req.json()) as { opId: string; datos: Omit<VersionTablaGaps, "version"> };
    opId = cuerpo.opId;
    datos = cuerpo.datos;
    if (typeof opId !== "string" || !datos || typeof datos.id !== "string") throw new Error();
  } catch {
    return NextResponse.json({ error: "Solicitud inválida" }, { status: 400 });
  }
  const errores = erroresVersion(datos);
  if (errores.length) return NextResponse.json({ error: errores[0] }, { status: 422 });

  const cofirmantes = new Map<string, Firmante>();
  for (const t of tokensDeFirma("gapsVersiones", datos)) {
    const id = verificarToken(t);
    const p = id ? await perfilDe(id) : null;
    if (p?.activo) cofirmantes.set(p.id, { id: p.id, nombre: p.nombre, roles: p.roles });
  }
  const ahora = new Date().toISOString();
  const v = validarGuardado({ coleccion: "gapsVersiones", antes: null, despues: datos, usuario, cofirmantes, ahora });
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 403 });
  const aprob = (v.datos as VersionTablaGaps).aprobacion;
  if (!aprob?.nombre?.trim() || !aprob.usuarioId) return NextResponse.json({ error: "Falta la firma «Aprobado por»." }, { status: 403 });

  const { data, error } = await supabaseAdmin().rpc("aprobar_version_gaps", {
    p_op: opId,
    p_usuario: usuario.id,
    p_id: datos.id,
    p_datos: { ...(v.datos as object), creadaEn: (v.datos as VersionTablaGaps).creadaEn || ahora },
  });
  if (error) return NextResponse.json({ error: error.code === "23505" ? "Esa versión ya fue aprobada." : error.message }, { status: 500 });
  const res = data as { estado: string; datos: VersionTablaGaps; rev: number };
  return NextResponse.json({ version: res.datos, rev: res.rev });
}
