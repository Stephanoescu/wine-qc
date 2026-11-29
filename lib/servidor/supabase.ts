// ============================================================
// Clientes de Supabase del servidor. Solo se importan desde rutas
// de /app/api y desde proxy.ts (nunca desde componentes).
// ============================================================
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

/** Cliente con la sesión del usuario (cookies de la petición). */
export async function supabaseSesion(): Promise<SupabaseClient> {
  const almacen = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (lista) => {
        try {
          for (const { name, value, options } of lista) almacen.set(name, value, options);
        } catch {
          // En algunas rutas no se pueden escribir cookies; el proxy renueva la sesión.
        }
      },
    },
  });
}

let admin: SupabaseClient | null = null;

/** Cliente con la clave secreta: ignora RLS. Solo después de validar al usuario. */
export function supabaseAdmin(): SupabaseClient {
  const secreta = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !secreta) throw new Error("Falta configurar SUPABASE_SECRET_KEY en el servidor.");
  admin ??= createClient(SUPABASE_URL, secreta, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

/** Cliente sin sesión guardada (para verificar la contraseña de otra cuenta). */
export function supabaseEfimero(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}
