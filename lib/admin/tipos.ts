// Datos de un usuario en la pantalla de Administración.
export interface UsuarioAdmin {
  id: string;
  nombre: string;
  email: string;
  roles: string[];
  activo: boolean;
  debeCambiarContrasena: boolean;
  ultimoIngreso: string | null;
}


/** Resultado de importar un registro del respaldo. */
export interface ResultadoImportacion {
  id: string;
  ok: boolean;
  error?: string;
}
