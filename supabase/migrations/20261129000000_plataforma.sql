-- ============================================================
-- VitiControl-IE · Fase 0: plataforma compartida
-- Usuarios y roles, registros de Recepción y Trituración,
-- tabla de gaps, bitácoras, borradores, operaciones idempotentes
-- y fotos en Storage.
--
-- Seguridad: los usuarios con sesión y cuenta activa solo LEEN.
-- Toda escritura pasa por el servidor de la app (clave secreta),
-- que valida el rol y las firmas antes de llamar a estas funciones.
-- ============================================================

-- ─────────────────────────────────────────
-- Usuarios y roles
-- ─────────────────────────────────────────
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) > 0),
  activo boolean not null default true,
  debe_cambiar_contrasena boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create table public.usuario_roles (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  rol text not null check (rol in (
    'Operario/a', 'Producción/Planta', 'Mantenimiento', 'Laboratorio',
    'Calidad', 'Enología', 'Recepción', 'Administrador'
  )),
  primary key (usuario_id, rol)
);

create or replace function public.es_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.perfiles p where p.id = auth.uid() and p.activo);
$$;

-- ─────────────────────────────────────────
-- Registros (el registro completo va en `datos`, como en la app)
-- ─────────────────────────────────────────
create table public.lotes (
  id text primary key,
  codigo_normalizado text not null,
  estado text,
  datos jsonb not null,
  rev integer not null default 1,
  creado_en timestamptz not null default now(),
  creado_por uuid references public.perfiles (id),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id)
);
create unique index lotes_codigo_unico on public.lotes (codigo_normalizado);

create table public.trituraciones (
  id text primary key,
  lote_id text not null references public.lotes (id) on delete restrict,
  codigo_lote text,
  estado text,
  datos jsonb not null,
  rev integer not null default 1,
  creado_en timestamptz not null default now(),
  creado_por uuid references public.perfiles (id),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id)
);
create unique index trituraciones_un_registro_por_lote on public.trituraciones (lote_id);

create table public.gaps_versiones (
  id text primary key,
  version integer not null,
  datos jsonb not null,
  rev integer not null default 1,
  creado_en timestamptz not null default now(),
  creado_por uuid references public.perfiles (id),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id)
);

create table public.comprobaciones_gap (
  id text primary key,
  datos jsonb not null,
  rev integer not null default 1,
  creado_en timestamptz not null default now(),
  creado_por uuid references public.perfiles (id),
  actualizado_en timestamptz not null default now(),
  actualizado_por uuid references public.perfiles (id)
);

-- Bitácora de cambios (copia de las entradas de cada registro): solo crece.
create table public.bitacora_cambios (
  id bigint generated always as identity primary key,
  coleccion text not null,
  registro_id text not null,
  posicion integer not null,
  entrada jsonb not null,
  usuario_id uuid references public.perfiles (id),
  creado_en timestamptz not null default now(),
  unique (coleccion, registro_id, posicion)
);

-- Bitácora de eliminaciones.
create table public.eliminaciones (
  id uuid primary key default gen_random_uuid(),
  coleccion text not null,
  registro_id text not null,
  codigo_lote text not null default '',
  estado text not null default '',
  motivo text not null,
  fecha text not null,
  usuario_id uuid references public.perfiles (id),
  usuario_nombre text,
  actualizado_en timestamptz not null default now(),
  unique (coleccion, registro_id, fecha)
);

-- Borradores de los asistentes: cada usuario ve solo los suyos.
create table public.borradores (
  usuario_id uuid not null references public.perfiles (id) on delete cascade,
  clave text not null,
  datos jsonb not null,
  actualizado_en timestamptz not null default now(),
  primary key (usuario_id, clave)
);

-- Operaciones ya aplicadas: un reintento devuelve el mismo resultado.
create table public.operaciones (
  op_id uuid primary key,
  usuario_id uuid references public.perfiles (id),
  resultado jsonb not null,
  creado_en timestamptz not null default now()
);

-- Fecha de actualización puesta por la base (cursor de sincronización).
create or replace function public.marcar_actualizado()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger lotes_actualizado before insert or update on public.lotes
  for each row execute function public.marcar_actualizado();
create trigger trituraciones_actualizado before insert or update on public.trituraciones
  for each row execute function public.marcar_actualizado();
create trigger gaps_versiones_actualizado before insert or update on public.gaps_versiones
  for each row execute function public.marcar_actualizado();
create trigger comprobaciones_gap_actualizado before insert or update on public.comprobaciones_gap
  for each row execute function public.marcar_actualizado();
create trigger eliminaciones_actualizado before insert or update on public.eliminaciones
  for each row execute function public.marcar_actualizado();
create trigger borradores_actualizado before insert or update on public.borradores
  for each row execute function public.marcar_actualizado();
create trigger perfiles_actualizado before update on public.perfiles
  for each row execute function public.marcar_actualizado();

create index lotes_por_actualizacion on public.lotes (actualizado_en);
create index trituraciones_por_actualizacion on public.trituraciones (actualizado_en);
create index gaps_versiones_por_actualizacion on public.gaps_versiones (actualizado_en);
create index comprobaciones_gap_por_actualizacion on public.comprobaciones_gap (actualizado_en);
create index eliminaciones_por_actualizacion on public.eliminaciones (actualizado_en);

-- ─────────────────────────────────────────
-- Row Level Security: solo lectura para usuarios activos
-- (sin políticas de escritura: insert/update/delete quedan negados)
-- ─────────────────────────────────────────
alter table public.perfiles enable row level security;
alter table public.usuario_roles enable row level security;
alter table public.lotes enable row level security;
alter table public.trituraciones enable row level security;
alter table public.gaps_versiones enable row level security;
alter table public.comprobaciones_gap enable row level security;
alter table public.bitacora_cambios enable row level security;
alter table public.eliminaciones enable row level security;
alter table public.borradores enable row level security;
alter table public.operaciones enable row level security;

create policy "Leer perfiles" on public.perfiles for select to authenticated
  using (id = auth.uid() or public.es_usuario_activo());
create policy "Leer roles" on public.usuario_roles for select to authenticated
  using (usuario_id = auth.uid() or public.es_usuario_activo());
create policy "Leer lotes" on public.lotes for select to authenticated using (public.es_usuario_activo());
create policy "Leer trituraciones" on public.trituraciones for select to authenticated using (public.es_usuario_activo());
create policy "Leer gaps" on public.gaps_versiones for select to authenticated using (public.es_usuario_activo());
create policy "Leer comprobaciones" on public.comprobaciones_gap for select to authenticated using (public.es_usuario_activo());
create policy "Leer bitácora" on public.bitacora_cambios for select to authenticated using (public.es_usuario_activo());
create policy "Leer eliminaciones" on public.eliminaciones for select to authenticated using (public.es_usuario_activo());
create policy "Leer mis borradores" on public.borradores for select to authenticated
  using (usuario_id = auth.uid() and public.es_usuario_activo());
-- operaciones: sin políticas (solo el servidor).

-- ─────────────────────────────────────────
-- Funciones de escritura (solo las ejecuta el servidor con la clave secreta)
-- ─────────────────────────────────────────

-- Guarda un registro con control de versión (rev) e idempotencia (op_id).
-- p_base_rev null = registro nuevo. Devuelve:
--   {"estado":"ok","rev":n}
--   {"estado":"conflicto","rev":n,"datos":{...},"actualizado_por":"…","actualizado_en":"…"}
create or replace function public.guardar_registro(
  p_op uuid,
  p_usuario uuid,
  p_coleccion text,
  p_id text,
  p_base_rev integer,
  p_datos jsonb,
  p_columnas jsonb default '{}'::jsonb,
  p_bitacora_desde integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previo jsonb;
  v_tabla text;
  v_rev integer;
  v_resultado jsonb;
  v_actual record;
begin
  select o.resultado into v_previo from public.operaciones o where o.op_id = p_op;
  if found then
    return v_previo || jsonb_build_object('repetida', true);
  end if;

  v_tabla := case p_coleccion
    when 'lotes' then 'lotes'
    when 'trituraciones' then 'trituraciones'
    when 'gapsVersiones' then 'gaps_versiones'
    when 'comprobaciones' then 'comprobaciones_gap'
    else null end;
  if v_tabla is null then
    raise exception 'Colección desconocida: %', p_coleccion;
  end if;

  if p_base_rev is null then
    execute format('select rev from public.%I where id = $1', v_tabla) into v_rev using p_id;
    if v_rev is not null then
      v_resultado := null; -- ya existe: conflicto
    else
      if v_tabla = 'lotes' then
        insert into public.lotes (id, codigo_normalizado, estado, datos, creado_por, actualizado_por)
        values (p_id, p_columnas->>'codigo_normalizado', p_columnas->>'estado', p_datos, p_usuario, p_usuario);
      elsif v_tabla = 'trituraciones' then
        insert into public.trituraciones (id, lote_id, codigo_lote, estado, datos, creado_por, actualizado_por)
        values (p_id, p_columnas->>'lote_id', p_columnas->>'codigo_lote', p_columnas->>'estado', p_datos, p_usuario, p_usuario);
      elsif v_tabla = 'gaps_versiones' then
        insert into public.gaps_versiones (id, version, datos, creado_por, actualizado_por)
        values (p_id, (p_columnas->>'version')::integer, p_datos, p_usuario, p_usuario);
      else
        insert into public.comprobaciones_gap (id, datos, creado_por, actualizado_por)
        values (p_id, p_datos, p_usuario, p_usuario);
      end if;
      v_resultado := jsonb_build_object('estado', 'ok', 'rev', 1);
    end if;
  else
    if v_tabla = 'lotes' then
      update public.lotes set datos = p_datos, rev = rev + 1, actualizado_por = p_usuario,
        codigo_normalizado = p_columnas->>'codigo_normalizado', estado = p_columnas->>'estado'
      where id = p_id and rev = p_base_rev returning rev into v_rev;
    elsif v_tabla = 'trituraciones' then
      update public.trituraciones set datos = p_datos, rev = rev + 1, actualizado_por = p_usuario,
        codigo_lote = p_columnas->>'codigo_lote', estado = p_columnas->>'estado'
      where id = p_id and rev = p_base_rev returning rev into v_rev;
    elsif v_tabla = 'gaps_versiones' then
      update public.gaps_versiones set datos = p_datos, rev = rev + 1, actualizado_por = p_usuario
      where id = p_id and rev = p_base_rev returning rev into v_rev;
    else
      update public.comprobaciones_gap set datos = p_datos, rev = rev + 1, actualizado_por = p_usuario
      where id = p_id and rev = p_base_rev returning rev into v_rev;
    end if;
    if v_rev is not null then
      v_resultado := jsonb_build_object('estado', 'ok', 'rev', v_rev);
    end if;
  end if;

  if v_resultado is null then
    -- Conflicto: el registro cambió (o ya existía). No se registra la operación:
    -- el usuario decidirá qué reaplicar sobre la versión actual.
    execute format(
      'select t.rev, t.datos, t.actualizado_en, coalesce(p.nombre, '''') as nombre
         from public.%I t left join public.perfiles p on p.id = t.actualizado_por
        where t.id = $1', v_tabla)
      into v_actual using p_id;
    return jsonb_build_object(
      'estado', 'conflicto',
      'rev', v_actual.rev,
      'datos', v_actual.datos,
      'actualizado_por', v_actual.nombre,
      'actualizado_en', v_actual.actualizado_en
    );
  end if;

  -- Copia de las entradas nuevas de la bitácora.
  if p_bitacora_desde is not null and jsonb_typeof(p_datos->'bitacora') = 'array' then
    insert into public.bitacora_cambios (coleccion, registro_id, posicion, entrada, usuario_id)
    select p_coleccion, p_id, e.pos - 1, e.val, p_usuario
      from jsonb_array_elements(p_datos->'bitacora') with ordinality as e(val, pos)
     where e.pos - 1 >= p_bitacora_desde
    on conflict (coleccion, registro_id, posicion) do nothing;
  end if;

  insert into public.operaciones (op_id, usuario_id, resultado) values (p_op, p_usuario, v_resultado);
  return v_resultado;
end;
$$;

-- Elimina un registro y deja la entrada en la bitácora de eliminaciones.
create or replace function public.eliminar_registro(
  p_op uuid,
  p_usuario uuid,
  p_coleccion text,
  p_id text,
  p_motivo text,
  p_fecha text,
  p_codigo text,
  p_estado text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previo jsonb;
  v_resultado jsonb := jsonb_build_object('estado', 'ok');
  v_nombre text;
begin
  select o.resultado into v_previo from public.operaciones o where o.op_id = p_op;
  if found then
    return v_previo || jsonb_build_object('repetida', true);
  end if;
  if p_coleccion = 'lotes' then
    if exists (select 1 from public.trituraciones t where t.lote_id = p_id) then
      return jsonb_build_object('estado', 'error', 'error', 'El lote tiene un registro de Trituración: elimínelo primero.');
    end if;
    delete from public.lotes where id = p_id;
  elsif p_coleccion = 'trituraciones' then
    delete from public.trituraciones where id = p_id;
  elsif p_coleccion = 'comprobaciones' then
    delete from public.comprobaciones_gap where id = p_id;
  else
    return jsonb_build_object('estado', 'error', 'error', 'Este registro no se puede eliminar.');
  end if;
  select nombre into v_nombre from public.perfiles where id = p_usuario;
  insert into public.eliminaciones (coleccion, registro_id, codigo_lote, estado, motivo, fecha, usuario_id, usuario_nombre)
  values (p_coleccion, p_id, coalesce(p_codigo, ''), coalesce(p_estado, ''), p_motivo, p_fecha, p_usuario, v_nombre)
  on conflict (coleccion, registro_id, fecha) do nothing;
  insert into public.operaciones (op_id, usuario_id, resultado) values (p_op, p_usuario, v_resultado);
  return v_resultado;
end;
$$;

-- Aprueba una nueva versión de la tabla de gaps: el número lo asigna la base
-- (máximo + 1, con bloqueo), así dos aprobaciones simultáneas no repiten número.
create or replace function public.aprobar_version_gaps(
  p_op uuid,
  p_usuario uuid,
  p_id text,
  p_datos jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previo jsonb;
  v_version integer;
  v_datos jsonb;
  v_resultado jsonb;
begin
  select o.resultado into v_previo from public.operaciones o where o.op_id = p_op;
  if found then
    return v_previo || jsonb_build_object('repetida', true);
  end if;
  lock table public.gaps_versiones in share row exclusive mode;
  select coalesce(max(version), 0) + 1 into v_version from public.gaps_versiones;
  v_datos := p_datos || jsonb_build_object('version', v_version);
  insert into public.gaps_versiones (id, version, datos, creado_por, actualizado_por)
  values (p_id, v_version, v_datos, p_usuario, p_usuario);
  v_resultado := jsonb_build_object('estado', 'ok', 'rev', 1, 'datos', v_datos);
  insert into public.operaciones (op_id, usuario_id, resultado) values (p_op, p_usuario, v_resultado);
  return v_resultado;
end;
$$;

revoke all on function public.guardar_registro(uuid, uuid, text, text, integer, jsonb, jsonb, integer) from public, anon, authenticated;
revoke all on function public.eliminar_registro(uuid, uuid, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.aprobar_version_gaps(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_registro(uuid, uuid, text, text, integer, jsonb, jsonb, integer) to service_role;
grant execute on function public.eliminar_registro(uuid, uuid, text, text, text, text, text, text) to service_role;
grant execute on function public.aprobar_version_gaps(uuid, uuid, text, jsonb) to service_role;

-- ─────────────────────────────────────────
-- Fotos: bucket privado. Los usuarios activos suben y ven; borra el servidor.
-- ─────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

create policy "Ver fotos" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and public.es_usuario_activo());
create policy "Subir fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotos' and public.es_usuario_activo());
