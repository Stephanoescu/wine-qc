// ============================================================
// Token de «Firmar con otra cuenta»: prueba, firmada por el servidor,
// de que esa persona escribió su contraseña en este dispositivo.
// Vale 24 h (para poder sincronizar después de un corte de conexión).
// ============================================================
import { createHmac, timingSafeEqual } from "node:crypto";

const VIGENCIA_MS = 24 * 60 * 60 * 1000;

function clave(): Buffer {
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!secreta) throw new Error("Falta SUPABASE_SECRET_KEY");
  return createHmac("sha256", secreta).update("viticontrol-firmas-v1").digest();
}

const b64 = (b: Buffer) => b.toString("base64url");

export function emitirToken(usuarioId: string, ahora = Date.now()): string {
  const cuerpo = b64(Buffer.from(JSON.stringify({ u: usuarioId, e: ahora + VIGENCIA_MS })));
  return `${cuerpo}.${b64(createHmac("sha256", clave()).update(cuerpo).digest())}`;
}

/** Id del usuario si el token es válido y está vigente. */
export function verificarToken(token: string, ahora = Date.now()): string | null {
  const [cuerpo, firma] = token.split(".");
  if (!cuerpo || !firma) return null;
  const esperada = createHmac("sha256", clave()).update(cuerpo).digest();
  const dada = Buffer.from(firma, "base64url");
  if (dada.length !== esperada.length || !timingSafeEqual(dada, esperada)) return null;
  try {
    const { u, e } = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as { u: string; e: number };
    return typeof u === "string" && typeof e === "number" && e > ahora ? u : null;
  } catch {
    return null;
  }
}
