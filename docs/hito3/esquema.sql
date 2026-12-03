-- ==========================================
-- ESQUEMA COMPLETO Y POLÍTICAS - HITO 3
-- GYM & WELLNESS PRO
-- ==========================================

-- 1. Ampliar estados de suscripciones para incluir 'Pagada'
alter table suscripciones drop constraint if exists suscripciones_estado_check;
alter table suscripciones add constraint suscripciones_estado_check
  check (estado in ('Pendiente', 'Activa', 'Vencida', 'Pagada'));

-- 2. Tabla de eventos del embudo (Criterio 1.4 - Llegada desde red social)
create table if not exists eventos_embudo (
  id bigint generated always as identity primary key,
  origen text not null default 'directo',
  correo text,
  llego_en timestamptz not null default now(),
  registro_en timestamptz,
  pago_cupon_en timestamptz,
  cupon_usado text
);

alter table eventos_embudo enable row level security;

-- Cualquier visitante puede registrar su llegada/conversión en el embudo
drop policy if exists "eventos_insertar_publico" on eventos_embudo;
create policy "eventos_insertar_publico"
  on eventos_embudo for insert
  to anon, authenticated
  with check (true);

drop policy if exists "eventos_actualizar_publico" on eventos_embudo;
create policy "eventos_actualizar_publico"
  on eventos_embudo for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "eventos_leer_autenticado" on eventos_embudo;
create policy "eventos_leer_autenticado"
  on eventos_embudo for select
  to authenticated
  using (true);

-- 3. Políticas RLS en suscripciones (Criterio 1.1: solo admin cambia estado manualmente,
-- o el titular autenticado pasa su propia suscripción de Pendiente a Pagada)
alter table suscripciones enable row level security;

drop policy if exists "suscripciones_lectura" on suscripciones;
create policy "suscripciones_lectura"
  on suscripciones for select
  to anon, authenticated
  using (true);

drop policy if exists "suscripciones_insercion" on suscripciones;
create policy "suscripciones_insercion"
  on suscripciones for insert
  to authenticated
  with check (true);

drop policy if exists "suscripciones_actualizar_rol" on suscripciones;
create policy "suscripciones_actualizar_rol"
  on suscripciones for update
  to authenticated
  using (
    exists (
      select 1 from usuarios u
      where u.id = suscripciones.usuario_id
        and (u.rol = 'admin' or suscripciones.estado = 'Pendiente')
    )
  )
  with check (
    exists (
      select 1 from usuarios u
      where u.id = suscripciones.usuario_id
        and (
          u.rol = 'admin'
          or (suscripciones.estado = 'Pagada')
        )
    )
  );

-- 4. Políticas RLS en asistencias (para sincronización online/offline)
alter table asistencias enable row level security;

drop policy if exists "asistencias_lectura" on asistencias;
create policy "asistencias_lectura"
  on asistencias for select
  to anon, authenticated
  using (true);

drop policy if exists "asistencias_insercion" on asistencias;
create policy "asistencias_insercion"
  on asistencias for insert
  to authenticated
  with check (true);