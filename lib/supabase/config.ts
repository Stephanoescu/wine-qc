// ============================================================
// Variables de entorno de Supabase (ver .env.example).
// Las NEXT_PUBLIC_ se graban al compilar: tras cambiarlas, redesplegar.
// ============================================================
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function supabaseConfigurado(): boolean {
  return SUPABASE_URL !== "" && SUPABASE_PUBLISHABLE_KEY !== "";
}

/** Bucket privado de las fotos. */
export const BUCKET_FOTOS = "fotos";
