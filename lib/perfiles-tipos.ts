// ============================================================
// Tipos de perfil registrados por los módulos.
// Maceración (Fase 2); Dosificación (Fase 3) y Trasiego (Fase 4) se agregan aquí.
// ============================================================
import { PERFIL_DOSIFICACION } from "@/lib/dosificacion/perfil";
import { PERFIL_MACERACION } from "@/lib/maceracion/perfil";
import type { DefinicionPerfil } from "@/lib/operacion/perfiles";

export const TIPOS_PERFIL: Record<string, DefinicionPerfil> = {
  [PERFIL_MACERACION.tipo]: PERFIL_MACERACION,
  [PERFIL_DOSIFICACION.tipo]: PERFIL_DOSIFICACION,
};
