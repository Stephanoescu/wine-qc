// ============================================================
// Cálculos de Dosificación (SW DOS 01, secciones 5.2, 6.1 y 7.2).
// Funciones puras, sin valores precargados: una entrada vacía o no
// positiva devuelve null (nunca se convierte en cero).
// ============================================================
import { redondear } from "@/lib/recepcion/validacion";

/** Protocolo del ensayo: 50 mL de muestra, solución al 50 % m/v, incrementos de 25 µL. */
export const ENSAYO = { muestraMl: 50, concentracion: "50 % m/v", incrementoUl: 25, dosisPorIncremento: 0.25 } as const;

/** Volumen acumulado en µL = 25 × n. */
export function volumenAcumuladoUl(n: number): number {
  return ENSAYO.incrementoUl * n;
}

/** Dosis equivalente en g/L = 0,25 × n. */
export function dosisEquivalente(n: number): number {
  return redondear(ENSAYO.dosisPorIncremento * n, 4);
}

/** Dosis posibles del ensayo hasta el tope autorizado (sin tope: ninguna). */
export function dosisDelEnsayo(tope: number | null): number[] {
  if (tope === null || !(tope > 0)) return [];
  const r: number[] = [];
  for (let k = 1; dosisEquivalente(k) <= tope + 1e-9; k++) r.push(dosisEquivalente(k));
  return r;
}

/** g/hL → g/L (÷ 100). */
export function gPorHLaGL(x: number): number {
  return redondear(x / 100, 6);
}

/** m (g) = d (g/L) × V (L). */
export function masaGramos(dosisGL: number | null, volumenL: number | null): number | null {
  if (dosisGL === null || volumenL === null || !(dosisGL > 0) || !(volumenL > 0)) return null;
  return redondear(dosisGL * volumenL, 3);
}

/** kg = g ÷ 1 000. */
export function aKg(g: number | null): number | null {
  return g === null ? null : redondear(g / 1000, 6);
}

/** Mosto de preparación = 10 kg por kg de ácido, solo si el perfil lo autoriza. */
export function mostoPreparacionKg(kgAcido: number | null, recetaAutorizada: boolean): number | null {
  if (!recetaAutorizada || kgAcido === null || !(kgAcido > 0)) return null;
  return redondear(kgAcido * 10, 6);
}

/** Litros = kg ÷ densidad medida (sin densidad, no se iguala kg a L). */
export function litrosDeMosto(kg: number | null, densidadKgL: number | null): number | null {
  if (kg === null || densidadKgL === null || !(densidadKgL > 0)) return null;
  return redondear(kg / densidadKgL, 3);
}
