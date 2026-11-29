// Elementos vacíos para los formularios de los catálogos.
import { VARIEDAD_POR_DEFECTO } from "@/lib/config/recepcion";
import { nuevoId } from "@/lib/recepcion/borrador";
import type { Campania, Equipo, Instrumento, Producto, ReferenciaEquipo, Tanque } from "./tipos";

const base = () => ({ id: nuevoId(), activo: true, creadoEn: "", updatedAt: "", bitacora: [] });

export const tanqueVacio = (): Tanque => ({
  ...base(),
  codigo: "",
  tipo: "maceracion",
  ubicacion: "",
  capacidadNominalL: "",
  capacidadNominalFuente: "",
  limiteRealL: "",
  limiteRealFuente: "",
  fueraDeServicio: false,
  observaciones: "",
});

export const equipoVacio = (): Equipo => ({
  ...base(),
  codigo: "",
  tipo: "bomba",
  ubicacion: "",
  marca: "",
  modelo: "",
  ficha: "",
  capacidad: "",
  entrada: "",
  salida: "",
  medio: "",
  duracion: "",
  fuente: "",
  referencias: [],
  adjuntos: [],
});

export const referenciaVacia = (tipo: ReferenciaEquipo["tipo"] = "limpieza"): ReferenciaEquipo => ({
  id: nuevoId(),
  tipo,
  codigo: "",
  fecha: "",
  vigenteHasta: "",
  responsable: "",
});

export const instrumentoVacio = (): Instrumento => ({
  ...base(),
  codigo: "",
  tipo: "termometro",
  ubicacion: "",
  marca: "",
  modelo: "",
  verificacionReferencia: "",
  verificadoHasta: "",
  responsable: "",
  adjuntos: [],
});

export const productoVacio = (): Producto => ({ ...base(), nombre: "", variedad: VARIEDAD_POR_DEFECTO, descripcion: "" });

export const campaniaVacia = (): Campania => ({ ...base(), nombre: "", inicio: "", fin: "" });
