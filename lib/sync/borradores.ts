// ============================================================
// Borradores de los asistentes: se guardan en el dispositivo y se
// sincronizan con la cuenta (solo su dueño los ve).
// ============================================================
import { borrarClave, escribirJSON, type Resultado } from "@/lib/almacen/local";
import { registrarBorrador } from "./cola";

export function guardarBorradorSync(clave: string, datos: unknown): Resultado {
  const r = escribirJSON(clave, datos);
  if (r.ok) registrarBorrador(clave, datos);
  return r;
}

export function borrarBorradorSync(clave: string): void {
  borrarClave(clave);
  registrarBorrador(clave, null);
}
