-- ============================================================
-- Primer Administrador de VitiControl-IE (se hace una sola vez por proyecto).
--
-- 1. En Supabase: Authentication > Users > Add user > Create new user.
--    Escriba su correo y una contraseña, y marque «Auto Confirm User».
-- 2. Abra SQL Editor, pegue este archivo, cambie CORREO y NOMBRE y pulse Run.
--    (No guarde su correo en el repositorio: edítelo solo en el SQL Editor.)
-- ============================================================
insert into public.perfiles (id, nombre, debe_cambiar_contrasena)
select id, 'NOMBRE Y APELLIDO', false
from auth.users
where email = lower('CORREO@EJEMPLO.COM')
on conflict (id) do update set activo = true;

insert into public.usuario_roles (usuario_id, rol)
select id, 'Administrador'
from auth.users
where email = lower('CORREO@EJEMPLO.COM')
on conflict do nothing;

-- Comprobación: debe mostrar una fila con su nombre y el rol Administrador.
select p.nombre, r.rol
from public.perfiles p
join public.usuario_roles r on r.usuario_id = p.id
join auth.users u on u.id = p.id
where u.email = lower('CORREO@EJEMPLO.COM');
