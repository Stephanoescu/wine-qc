// ============================================================
// Proxy (antes «middleware»): renueva la sesión de Supabase en las
// cookies y envía a /login a quien entra sin sesión. Es una
// comprobación rápida; los permisos reales se validan en /api.
// ============================================================
import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, supabaseConfigurado } from "@/lib/supabase/config";

const PUBLICAS = new Set(["/", "/login"]);

export async function proxy(request: NextRequest) {
  if (!supabaseConfigurado()) return NextResponse.next({ request });
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista, cabeceras) => {
        for (const { name, value } of lista) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of lista) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(cabeceras ?? {})) response.headers.set(k, v);
      },
    },
  });
  // getClaims valida el token (y lo renueva si venció).
  const { data } = await supabase.auth.getClaims();
  const conSesion = !!data?.claims?.sub;
  const ruta = request.nextUrl.pathname;
  if (!conSesion && !PUBLICAS.has(ruta)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = ruta === "/inicio" ? "" : `?siguiente=${encodeURIComponent(ruta + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  // Todo menos la API (valida su propia sesión), archivos estáticos e imágenes.
  matcher: ["/((?!api/|_next/static|_next/image|images/|favicon.ico|manifest.webmanifest|icon|apple-icon).*)"],
};
